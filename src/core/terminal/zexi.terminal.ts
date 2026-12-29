import atomix from "@nasriya/atomix";
import terminalIO from "./io";
import consoleStyler from "./styling/styler";
import TerminalLogService from "./logging/log.service";
import ZexiTerminalInteraction from "./interaction/terminal.interaction";
import ZexiTerminalInteractionsCore from "./interaction/core/interactions/terminal.interactions.core";

import ZexiTerminalControllerInstance from "./controller/controller";

import { ZEXI_LOG_LEVELS } from "./types";
import type { TerminalEventName, TerminalEvents, UnsubscribeHandler } from "./events/types";
import type { TerminalLogOptions, ZexiLogLevel, ZexiTerminalConfigs, ZexiTerminalOptions } from "./types";

/**
 * Stable queue task identifier used for one-time terminal I/O initialization.
 *
 * Synchronous terminal methods use this identifier to avoid adding more than
 * one pending initialization task to the shared terminal queue. The task
 * initializes terminal I/O as a whole: screen policy, initial cursor
 * tracking, terminal-size polling, and readiness for buffered output.
 *
 * @since 1.0.0
 */
const CURSOR_INITIALIZATION_ID = 'cursor-position-initialization-id' as const;
const hasOwnProp = atomix.dataTypes.record.hasOwnProperty;

/**
 * Controls the Zexi terminal and provides the primary API for logging,
 * terminal events, and screen management.
 *
 * A `ZexiTerminal` instance does not directly manipulate the terminal
 * screen. All output is routed through the shared Zexi terminal controller
 * and screen engine.
 *
 * Multiple terminal instances may coexist with independent configuration,
 * such as different log levels or metadata preferences. These instances
 * share the same underlying screen engine and event system.
 *
 * ---------------------------------------------------------------------
 * 🔷 LOGGING
 * ---------------------------------------------------------------------
 *
 * The terminal provides the following logging levels:
 *
 * - `debug`
 * - `info`
 * - `warn`
 * - `error`
 * - `fatal`
 *
 * Each log operation:
 *
 * 1. Renders the supplied value into the canonical JSON representation.
 * 2. Creates an immutable log event containing the original value,
 *    serialized representation, and printable representation.
 * 3. Emits the level-specific event.
 * 4. Emits the general `log` event.
 * 5. Optionally prints the event to the terminal screen according to
 *    the terminal's configured log level.
 *
 * The printable representation may use either the JSON or debug renderer.
 * This affects terminal output only; emitted events retain their canonical
 * JSON representation.
 *
 * ---------------------------------------------------------------------
 * 🔷 EVENTS
 * ---------------------------------------------------------------------
 *
 * Events are shared by all `ZexiTerminal` instances.
 *
 * Event listeners can subscribe to:
 *
 * - individual log levels such as `log.error`
 * - the general `log` event
 * - terminal lifecycle events such as `clear`
 *
 * A log event is emitted first through its level-specific event and then
 * through the general `log` event. Both emissions reference the same
 * immutable event object.
 *
 * Event subscriptions may be registered using either {@link events.on}
 * or {@link events.once}.
 *
 * ---------------------------------------------------------------------
 * 🔷 SCREEN MANAGEMENT
 * ---------------------------------------------------------------------
 *
 * The terminal exposes high-level screen operations rather than allowing
 * callers to manipulate screen cells directly.
 *
 * Calling {@link clear} clears the shared screen engine and emits a
 * corresponding `clear` event.
 *
 * ---------------------------------------------------------------------
 * 🔷 TERMINAL CONFIGURATION
 * ---------------------------------------------------------------------
 *
 * Each terminal instance maintains its own:
 *
 * - {@link logLevel}
 * - {@link includeMetadata}
 *
 * configuration.
 *
 * These settings affect how that particular terminal instance prints
 * events. They do not create a separate screen or event system.
 *
 * @since 1.0.0
 */
export class ZexiTerminal {
    // Exported intentionally: ZexiTerminal is part of the public API and
    // consumers may create additional instances with independent configuration.
    // Do not remove this export merely because the package also provides a
    // pre-created terminal instance.

    /**
     * Shared terminal controller used by every `ZexiTerminal` instance.
     *
     * The controller owns the terminal-wide resources, including the screen
     * engine and event emitter. It is intentionally shared so that creating
     * another `ZexiTerminal` does not create another terminal screen or another
     * event system.
     *
     * @internal
     * @since 1.0.0
     */
    static readonly #_ct = ZexiTerminalControllerInstance;

    /**
     * Configuration local to this terminal instance.
     *
     * These values affect how this particular instance prints events. They do
     * not create or modify a separate screen engine or event emitter.
     *
     * @internal
     * @since 1.0.0
     */
    readonly #_configs: ZexiTerminalConfigs;

    /**
     * Logging collaborator responsible for log event creation, rendering, and
     * queued output. It receives this terminal's mutable configuration object
     * and the screen-initialization hook so logging stays coordinated with the
     * terminal without making `ZexiTerminal` inherit from the logging service.
     *
     * @internal
     * @since 1.0.0
     */
    readonly #_logService: TerminalLogService;

    /**
     * Interaction interface for dynamic entries, prompts, confirmations, and
     * selections. It uses this instance's logging service and screen
     * initialization hook to coordinate interactive terminal operations.
     *
     * @internal
     * @since 1.0.0
     */
    readonly #_interactions: ZexiTerminalInteraction;

    /**
     * Creates a Zexi terminal interface.
     *
     * The created instance has its own logging configuration while sharing
     * the underlying screen engine and event system with other terminal
     * instances.
     *
     * @param options Optional terminal configuration.
     *
     * @throws {TypeError}
     * Thrown when `options` is provided but is not an object.
     *
     * @since 1.0.0
     */
    constructor(options?: ZexiTerminalOptions) {
        const configs: ZexiTerminalConfigs = {
            logLevel: 'debug',
            includeMetadata: false
        }

        this.#_configs = configs;
        const ensureScreenInitialized = () => this.#_helpers.ensureScreenInitialized();

        this.#_logService = new TerminalLogService(configs, ensureScreenInitialized);
        this.#_interactions = new ZexiTerminalInteraction(
            new ZexiTerminalInteractionsCore(this.#_logService, ensureScreenInitialized)
        );

        if (options !== undefined) {
            if (!atomix.valueIs.record(options)) {
                throw new TypeError(`Expected \`options\` to be an object, received \`${typeof options}\``);
            }

            if (hasOwnProp(options, 'includeMetadata')) {
                this.includeMetadata = options.includeMetadata!;
            }

            if (hasOwnProp(options, 'logLevel')) {
                this.logLevel = options.logLevel!;
            }
        }
    }

    /**
     * Instance-bound screen lifecycle operations used by terminal methods and
     * the logging collaborator.
     *
     * Logging itself is delegated to {@link #_logService}; this helper remains on
     * `ZexiTerminal` because screen initialization belongs to the terminal's
     * screen lifecycle, not to the log service.
     *
     * @internal
     * @since 1.0.0
     */
    readonly #_helpers = {
        /**
         * Ensures that terminal I/O initialization is queued before a screen
         * operation is queued.
         *
         * The public logging, clearing, and entry-creation methods remain
         * synchronous at their call boundary, while initialization performs
         * asynchronous terminal queries. This helper therefore inserts an
         * initialization task into the shared controller queue instead of
         * awaiting it in the caller.
         *
         * ---------------------------------------------------------------------
         * 🔷 INITIALIZATION OWNERSHIP
         * ---------------------------------------------------------------------
         *
         * The queued action calls {@link terminalIO.initialize}. Terminal I/O
         * owns screen selection, the initial cursor query, terminal-size
         * detection, and the readiness signal that flushes intercepted writes.
         * The screen engine and TOM consume that initialized state; they do not
         * initialize it themselves.
         *
         * ---------------------------------------------------------------------
         * 🔷 DUPLICATE PREVENTION
         * ---------------------------------------------------------------------
         *
         * The helper returns without adding work when the queue already has
         * this initialization task or when the process-wide screen lifecycle
         * has left STANDBY. The stable task identifier covers the interval
         * before the queued action begins; the lifecycle check covers an
         * initialization that is already running, completed, or failed.
         *
         * Since the screen lifecycle is shared, initialization is scheduled
         * only once across all ZexiTerminal instances.
         *
         * ---------------------------------------------------------------------
         * 🔷 EXECUTION ORDER
         * ---------------------------------------------------------------------
         *
         * The task uses priority 0 so it runs before screen-dependent tasks
         * added by the same terminal API operation. This is a queue-ordering
         * guarantee; the helper itself does not wait for the task to complete.
         *
         * ---------------------------------------------------------------------
         * 🔷 REJECTION HANDLING
         * ---------------------------------------------------------------------
         *
         * If the queued initialization action rejects, its rejection handler
         * creates a fatal log event with printing disabled and writes the
         * formatted diagnostic through process.stderr. This helper does not
         * synchronously throw that asynchronous failure and does not disable
         * queue execution.
         *
         * The lifecycle check prevents this helper from scheduling a retry
         * after screen initialization has moved out of STANDBY, including
         * after a failed attempt.
         *
         * ---------------------------------------------------------------------
         * 🔷 SYNCHRONOUS CONTRACT
         * ---------------------------------------------------------------------
         *
         * This function returns void immediately. It only ensures that the
         * one-time task is present or that initialization has already begun;
         * the task queue performs the asynchronous work before dependent
         * screen operations.
         *
         * @since 1.0.0
         */
        ensureScreenInitialized: () => {
            const ct = ZexiTerminal.#_ct;

            if (
                ct.queue.hasTask(CURSOR_INITIALIZATION_ID) ||
                terminalIO.initState !== 'STANDBY'
            ) {
                return;
            }

            ct.queue.addTask({
                id: CURSOR_INITIALIZATION_ID,
                priority: 0,
                type: 'initialization',
                action: async () => {
                    await terminalIO.initialize();
                },
                onReject: (err: Error) => {
                    const red = (text: string) => consoleStyler.format(text, { color: 'red' });
                    const dimRed = (text: string) => consoleStyler.format(text, { style: 'dim', color: 'red' });

                    const errMsg = [
                        red('#'.repeat(80)),
                        consoleStyler.format('Unable to initialize the terminal screen.', { style: ['bold', 'underline'], color: 'red' }),
                        dimRed('Zexi could not establish the terminal state required for screen rendering.'),
                        `${dimRed('Please report this error to the Zexi team at:')} ${consoleStyler.format('https://github.com/nasriyasoftware/Zexi/issues/new', { style: 'underline', color: 'yellow' })}`,
                        red('#'.repeat(80)),
                        '\n\n',
                        String(err)
                    ].join('\n');

                    this.#_logService.fatal({ message: errMsg, error: err }, { print: false });
                    process.stderr.write(errMsg);
                }
            });
        }
    }

    /**
     * Event subscription interface for the Zexi terminal.
     *
     * Event subscriptions are backed by the shared terminal event system,
     * meaning listeners registered through one `ZexiTerminal` instance can
     * receive events emitted through another instance.
     *
     * @since 1.0.0
     */
    readonly events = {
        /**
         * Registers a persistent listener for a terminal event.
         *
         * The handler remains registered until the returned unsubscribe
         * function is called.
         *
         * @template E The terminal event name.
         *
         * @param event Name of the event to listen for.
         * @param handler Function invoked whenever the event is emitted.
         *
         * @returns A function that removes the registered handler.
         *
         * @since 1.0.0
         */
        on: <E extends TerminalEventName>(
            event: E,
            handler: TerminalEvents[E]
        ): UnsubscribeHandler => {
            ZexiTerminal.#_ct.events.on<TerminalEventName>(event, handler);
            return () => ZexiTerminal.#_ct.events.remove.handler(event, handler);
        },

        /**
         * Registers a listener that is invoked at most once.
         *
         * The listener is automatically removed after its first invocation.
         *
         * @template E The terminal event name.
         *
         * @param event Name of the event to listen for.
         * @param handler Function invoked when the event is emitted.
         *
         * @returns A function that removes the registered handler before it
         * is invoked.
         *
         * @since 1.0.0
         */
        once: <E extends TerminalEventName>(
            event: E,
            handler: TerminalEvents[E]
        ): UnsubscribeHandler => {
            ZexiTerminal.#_ct.events.on<TerminalEventName>(event, handler, { once: true });
            return () => ZexiTerminal.#_ct.events.remove.handler(event, handler);
        },

        /**
         * Retrieves the names of all events that currently have registered
         * listeners on the shared terminal event emitter.
         *
         * This does not represent all event names supported by Zexi. An event name
         * is included only while one or more handlers are registered for that
         * event.
         *
         * @returns The event names with active listeners.
         *
         * @since 1.0.0
         */
        get eventNames() {
            return ZexiTerminal.#_ct.events.eventNames;
        }
    }

    /**
     * Creates another terminal interface with the specified configuration.
     *
     * The returned instance has independent terminal configuration but shares
     * the same underlying screen engine and event system.
     *
     * This method is useful when different parts of an application need
     * different logging policies without creating separate terminal screens.
     *
     * @param options Optional configuration for the new terminal instance.
     *
     * @returns A new `ZexiTerminal` instance.
     *
     * @since 1.0.0
     */
    with(options?: ZexiTerminalOptions): ZexiTerminal {
        return new ZexiTerminal(options);
    }

    /**
     * Waits until the terminal has finished processing all queued operations.
     *
     * The returned promise resolves only when the terminal's operation queue has
     * no remaining work to process. Terminal operations that are scheduled while
     * the queue is being drained are also processed before the promise resolves.
     *
     * This method is useful when code needs to synchronize with terminal output
     * before continuing with another operation, completing a lifecycle transition,
     * or exiting the process.
     *
     * If the terminal queue is already empty when this method is called, the
     * returned promise resolves without waiting for additional work. If the queue
     * is currently processing operations, the returned promise remains pending
     * until the queue becomes completely idle.
     *
     * Multiple calls made while the queue is processing return the same pending
     * promise, allowing different parts of an application to wait for the same
     * terminal drain operation without creating additional synchronization work.
     *
     * Calling this method does not prevent additional terminal operations from
     * being scheduled. Such operations are included in the drain as long as they
     * are processed before the queue becomes completely idle.
     *
     * @returns A promise that resolves when the terminal operation queue has
     * completely drained and has no remaining work.
     *
     * @example
     * ```ts
     * zexi.terminal.info("Shutting down...");
     *
     * await zexi.terminal.drain();
     *
     * process.exit(0);
     * ```
     *
     * @example
     * ```ts
     * await application.run();
     *
     * await zexi.terminal.drain();
     *
     * // All terminal operations, including operations scheduled while the
     * // queue was draining, have completed.
     * await cleanup();
     * ```
     *
     * @since 1.0.0
     */
    drain(): Promise<void> {
        return ZexiTerminal.#_ct.queue.untilComplete();
    }

    /**
     * Determines whether log metadata is included when printing log entries.
     *
     * When enabled, printed log entries include their timestamp and log level.
     *
     * This setting affects terminal output only and does not modify emitted
     * events.
     *
     * @defaultValue false
     *
     * @since 1.0.0
     */
    get includeMetadata(): boolean { return this.#_configs.includeMetadata; }

    /**
     * Determines whether log metadata is included when printing log entries.
     *
     * @param value Whether metadata should be included.
     *
     * @throws {TypeError}
     * Thrown when `value` is not a boolean.
     *
     * @since 1.0.0
     */
    set includeMetadata(value: boolean) {
        if (typeof value !== 'boolean') {
            throw new TypeError(`Expected \`includeMetadata\` to be a boolean, received \`${typeof value}\``);
        }

        this.#_configs.includeMetadata = value;
    }

    /**
     * Gets the minimum log level printed by this terminal instance.
     *
     * Log levels are ordered from lowest to highest severity:
     *
     * `debug < info < warn < error < fatal`
     *
     * Events are emitted regardless of this setting. The setting only
     * determines which events are printed to the terminal screen.
     *
     * @defaultValue `"debug"`
     *
     * @since 1.0.0
     */
    get logLevel(): ZexiLogLevel { return this.#_configs.logLevel; }

    /**
     * Sets the minimum log level printed by this terminal instance.
     *
     * Events below the configured level remain available to event listeners;
     * they are simply not printed by this terminal instance.
     *
     * @param value Minimum log level to print.
     *
     * @throws {Error}
     * Thrown when `value` is not a valid Zexi log level.
     *
     * @since 1.0.0
     */
    set logLevel(value: ZexiLogLevel) {
        if (!ZEXI_LOG_LEVELS.includes(value)) {
            throw new Error(`Invalid log level: ${value}`);
        }

        this.#_configs.logLevel = value;
    }

    /**
     * Provides interactive terminal operations, including dynamic entries,
     * prompts, confirmations, and selections.
     *
     * These operations use the terminal's shared screen infrastructure.
     *
     * @returns The interaction interface for this terminal instance.
     *
     * @since 1.0.0
     */
    get interactions() { return this.#_interactions }

    /**
     * Schedules a clear operation for the shared terminal screen.
     *
     * The clear operation is added to the terminal task queue so that it is
     * serialized with other screen-engine operations.
     *
     * Before scheduling the operation, terminal I/O initialization is ensured
     * through the shared queue. The screen engine then moves to row zero,
     * column zero and clears that line and all rows below it before resetting
     * its terminal object model. This erases the active screen from its
     * origin; it is not limited to output previously written by Zexi.
     *
     * ---------------------------------------------------------------------
     * 🔷 QUEUED EXECUTION
     * ---------------------------------------------------------------------
     *
     * The screen is not cleared immediately when this method is called.
     *
     * Instead:
     *
     * - terminal I/O initialization is ensured
     * - a clear task is added to the shared terminal queue
     * - the queued task clears the active screen from its origin and resets
     *   the screen engine's managed entries
     * - a `clear` event is emitted after the screen has been cleared
     *
     * The clear task uses the same priority as logging tasks, so screen
     * operations preserve the order in which the API calls are made.
     *
     * ---------------------------------------------------------------------
     * 🔷 EVENT
     * ---------------------------------------------------------------------
     *
     * Once the screen has been cleared, a `clear` event is emitted containing:
     *
     * - a unique operation identifier
     * - the timestamp at which the clear operation was executed
     * - the `clear` event name
     *
     * The emitted event is deeply frozen before being dispatched.
     *
     * ---------------------------------------------------------------------
     * 🔷 SYNCHRONOUS API
     * ---------------------------------------------------------------------
     *
     * This method schedules the clear operation synchronously and returns
     * immediately. It does not wait for the queued operation or its event
     * listeners to complete.
     *
     * The actual screen mutation and `clear` event emission occur asynchronously
     * through the shared terminal task queue.
     *
     * @returns Immediately after scheduling the clear operation.
     *
     * @since 1.0.0
     */
    clear(): void {
        this.#_helpers.ensureScreenInitialized();

        ZexiTerminal.#_ct.queue.addTask({
            priority: 1,
            type: 'clear',
            action: async () => {
                ZexiTerminal.#_ct.screenEngine.clear();

                await ZexiTerminal.#_ct.events.emit('clear', atomix.dataTypes.object.deepFreeze({
                    id: crypto.randomUUID(),
                    time: new Date().toISOString(),
                    name: 'clear'
                }));
            },
        });
    }

    /**
     * Logs a message at the `fatal` level.
     *
     * Fatal messages represent the highest-severity logging level.
     *
     * The message is processed and emitted synchronously. If printing is enabled,
     * the resulting terminal operation is scheduled through the shared terminal
     * task queue.
     *
     * @param value - Value to render and log.
     * @param options - Controls the printable renderer, ANSI handling, trace
     * capture, and printing. Disabling printing still emits log events.
     * @returns Immediately after processing the log event and scheduling any
     * terminal output.
     *
     * @since 1.0.0
     */
    fatal(value: unknown, options?: TerminalLogOptions): void {
        return this.#_logService.fatal(value, options);
    }

    /**
     * Logs a message at the `error` level.
     *
     * Error messages represent serious failures that occurred during application
     * execution.
     *
     * The message is processed and emitted synchronously. If printing is enabled,
     * the resulting terminal operation is scheduled through the shared terminal
     * task queue.
     *
     * @param value - Value to render and log.
     * @param options - Controls the printable renderer, ANSI handling, trace
     * capture, and printing. Disabling printing still emits log events.
     * @returns Immediately after processing the log event and scheduling any
     * terminal output.
     *
     * @since 1.0.0
     */
    error(value: unknown, options?: TerminalLogOptions): void {
        return this.#_logService.error(value, options);
    }

    /**
     * Logs a message at the `warn` level.
     *
     * Warning messages indicate potentially problematic conditions that do not
     * necessarily prevent the application from continuing.
     *
     * The message is processed and emitted synchronously. If printing is enabled,
     * the resulting terminal operation is scheduled through the shared terminal
     * task queue.
     *
     * @param value - Value to render and log.
     * @param options - Controls the printable renderer, ANSI handling, trace
     * capture, and printing. Disabling printing still emits log events.
     * @returns Immediately after processing the log event and scheduling any
     * terminal output.
     *
     * @since 1.0.0
     */
    warn(value: unknown, options?: TerminalLogOptions): void {
        return this.#_logService.warn(value, options);
    }

    /**
     * Logs a message at the `info` level.
     *
     * Informational messages describe normal application activity or state.
     *
     * The message is processed and emitted synchronously. If printing is enabled,
     * the resulting terminal operation is scheduled through the shared terminal
     * task queue.
     *
     * @param value - Value to render and log.
     * @param options - Controls the printable renderer, ANSI handling, trace
     * capture, and printing. Disabling printing still emits log events.
     * @returns Immediately after processing the log event and scheduling any
     * terminal output.
     *
     * @since 1.0.0
     */
    info(value: unknown, options?: TerminalLogOptions): void {
        return this.#_logService.info(value, options);
    }

    /**
     * Logs a message at the `debug` level.
     *
     * Debug messages are intended for detailed diagnostic information.
     *
     * The message is processed and emitted synchronously. If printing is enabled,
     * the resulting terminal operation is scheduled through the shared terminal
     * task queue.
     *
     * @param value - Value to render and log.
     * @param options - Controls the printable renderer, ANSI handling, trace
     * capture, and printing. Disabling printing still emits log events.
     * @returns Immediately after processing the log event and scheduling any
     * terminal output.
     *
     * @since 1.0.0
     */
    debug(value: unknown, options?: TerminalLogOptions): void {
        return this.#_logService.debug(value, options);
    }
}

/**
 * The process-wide Zexi terminal instance.
 *
 * This singleton is the package's primary terminal API for logging, events,
 * prompts, confirmations, and managed screen operations. It shares the
 * terminal controller, screen engine, event system, and terminal I/O
 * coordinator with any additional {@link ZexiTerminal} instances.
 *
 * Use this instance for ordinary terminal operations. Create a
 * {@link ZexiTerminal} explicitly only when per-instance terminal
 * configuration, such as a separate log level, is needed.
 *
 * @since 1.0.0
 */
const zexiTerminal = new ZexiTerminal();
export default zexiTerminal;
