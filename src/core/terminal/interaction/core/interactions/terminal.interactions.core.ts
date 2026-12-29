import ZexiTerminalControllerInstance from "../../../controller/controller";
import TerminalCell from "../../../screen/tom/cells/terminal.cell";
import type TerminalLogService from "../../../logging/log.service";
import type {
    TerminalCellLogOptions,
    TerminalCellOptions,
    TerminalCellTask,
    TerminalCellUpdateLogger
} from "../../../screen/tom/types";

const ct = ZexiTerminalControllerInstance;

/**
 * ---------------------------------------------------------------------
 * 🔷 TERMINAL INTERACTIONS CORE
 * ---------------------------------------------------------------------
 *
 * Provides the internal operations required by terminal interaction features
 * to create and manage dynamic terminal entries.
 *
 * This class acts as the coordination layer between the terminal's screen
 * engine, task queue, and logging service. It centralizes the operations
 * shared by interaction features without exposing terminal infrastructure
 * directly to those features.
 *
 * The core is instantiated for an owning terminal and receives the
 * dependencies required to coordinate screen initialization and logging.
 * Feature implementations receive this core when they need to create
 * terminal entries.
 *
 * ---------------------------------------------------------------------
 * 🔷 SCREEN INITIALIZATION
 * ---------------------------------------------------------------------
 *
 * Entry creation requires the terminal screen to be initialized before
 * printable output is scheduled.
 *
 * Rather than owning terminal initialization itself, the core receives an
 * initialization callback from its owning terminal. This preserves the
 * terminal's responsibility for setup while allowing interaction operations
 * to enforce the required ordering.
 *
 * The callback is invoked before entry creation is added to the task queue.
 *
 * ---------------------------------------------------------------------
 * 🔷 LOGGING INTEGRATION
 * ---------------------------------------------------------------------
 *
 * The core coordinates dynamic entry logging through the terminal's logging
 * service.
 *
 * Dynamic entry updates are not logged by default. When an update explicitly
 * enables logging, its already-rendered value is forwarded to the logging
 * service using the requested log level.
 *
 * The core does not serialize or render the value again. This avoids
 * duplicating the rendering work already performed by the entry.
 *
 * The logging service is provided as a collaborator rather than inherited,
 * keeping interaction management separate from the terminal's logging
 * responsibilities.
 *
 * ---------------------------------------------------------------------
 * 🔷 ENTRY LIFECYCLE
 * ---------------------------------------------------------------------
 *
 * The core is responsible for creating entries through the terminal's screen
 * engine and attaching the update logger to successfully created entries.
 *
 * Entry creation is scheduled through the terminal task queue, ensuring
 * screen operations follow the queue's execution and priority rules.
 *
 * The returned entry remains responsible for its own subsequent updates and
 * finalization. The core provides the integration required for those updates
 * to participate in the terminal logging pipeline when requested.
 *
 * ---------------------------------------------------------------------
 * 🔷 INTERNAL DESIGN
 * ---------------------------------------------------------------------
 *
 * This class is an implementation detail of the terminal interaction system.
 * It is not intended to be instantiated or accessed directly by package
 * consumers.
 *
 * Its responsibilities are deliberately limited to coordinating operations
 * that require access to terminal infrastructure. Individual interaction
 * features remain responsible for their own input handling, validation,
 * presentation, and interaction-specific behavior.
 *
 * @internal
 * @since 1.0.0
 */
export class ZexiTerminalInteractionsCore {
    /**
     * Callback supplied by the owning terminal to ensure screen initialization
     * is queued before this service schedules printable output.
     *
     * Keeping initialization in the owner avoids coupling the service to
     * terminal setup policy while preserving the ordering required for screen
     * writes.
     *
     * @internal
     * @since 1.0.0
     */
    readonly #_ensureScreenInitialized: () => void;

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
     * Handles log requests produced by dynamic terminal entry updates.
     *
     * Entry updates are not logged by default. When logging is explicitly enabled,
     * the already-rendered entry value is forwarded to the terminal logging
     * pipeline using the requested log level.
     *
     * The value is passed directly to the entry logging path without being
     * serialized or rendered again.
     *
     * @param value - Already-rendered terminal entry value to log.
     * @param configs - Resolved logging configuration for the update.
     *
     * @internal
     * @since 1.0.0
     */
    readonly #_cellsLogger: TerminalCellUpdateLogger = (value, configs) => {
        if (configs.log !== true) { return }
        this.#_logService.logEntry(configs.level, value);
    }

    /**
     * Initializes the terminal interaction core.
     *
     * Stores the collaborators required to coordinate dynamic terminal entry
     * creation with screen initialization and logging.
     *
     * The logging service is retained for forwarding explicitly enabled entry
     * update logs. The initialization callback is retained so entry creation
     * can request screen initialization before scheduling its task.
     *
     * Neither dependency is constructed or owned by this class. Both are
     * supplied by the owning terminal, preserving the separation between
     * terminal lifecycle management and interaction operations.
     *
     * @param logService - Logging service belonging to the owning terminal.
     *     Used to forward log requests generated by dynamic entry updates.
     * @param ensureScreenInitialized - Callback supplied by the owning
     *     terminal. Ensures screen initialization is queued before printable
     *     output is scheduled.
     *
     * @internal
     * @since 1.0.0
     */
    constructor(
        logService: TerminalLogService,
        ensureScreenInitialized: () => void
    ) {
        this.#_logService = logService;
        this.#_ensureScreenInitialized = ensureScreenInitialized;
    }

    /**
     * Creates a dynamic terminal entry.
     *
     * A dynamic entry provides a persistent, independently updatable region of
     * terminal output. The returned entry can be used to modify its output after
     * it has been created.
     *
     * Unlike standard logging methods, dynamic entries are intended for output
     * whose content changes over time, such as progress indicators, status
     * displays, and other live terminal information.
     *
     * Creating or updating an entry does not emit log events unless logging is
     * explicitly enabled through the corresponding logging options.
     *
     * ---------------------------------------------------------------------
     * 🔷 INITIAL VALUE
     * ---------------------------------------------------------------------
     *
     * An entry may be initialized with either:
     *
     * - a direct string value
     * - template parameters and a template
     *
     * ```ts
     * const entry = await terminal.interactions.createEntry({
     *     value: 'Loading...'
     * });
     * ```
     *
     * Or:
     *
     * ```ts
     * const entry = await terminal.interactions.createEntry({
     *     template: 'Progress: ${value}%',
     *     params: { value: 0 }
     * });
     * ```
     *
     * ---------------------------------------------------------------------
     * 🔷 INITIAL VALUE LOGGING
     * ---------------------------------------------------------------------
     *
     * The initial rendered value can optionally be emitted as a log event when
     * the entry is created.
     *
     * ```ts
     * const entry = await terminal.interactions.createEntry(
     *     { value: 'Server started.' },
     *     { log: true, level: 'info' }
     * );
     * ```
     *
     * Logging the initial value does not change how the entry is rendered or
     * managed as dynamic terminal output.
     *
     * ---------------------------------------------------------------------
     * 🔷 LIFECYCLE
     * ---------------------------------------------------------------------
     *
     * The returned entry remains associated with its terminal output and can be
     * updated using its public API:
     *
     * ```ts
     * entry.update('Complete');
     * ```
     *
     * Template-based entries can update their parameters independently:
     *
     * ```ts
     * entry.updateParams({ value: 50 });
     * ```
     *
     * Individual updates may optionally emit log events:
     *
     * ```ts
     * entry.update(
     *     'Download complete.',
     *     { log: true, level: 'info' }
     * );
     * ```
     *
     * An entry may be permanently finalized when its output is complete.
     *
     * ---------------------------------------------------------------------
     * 🔷 ERROR HANDLING
     * ---------------------------------------------------------------------
     *
     * The returned promise may be rejected if the entry cannot be created.
     *
     * If the terminal's cursor position could not be initialized, the promise
     * is rejected with a message describing the failure.
     *
     * Other errors encountered while creating the entry are propagated through
     * the returned promise.
     *
     * Callers should therefore handle the returned promise accordingly:
     *
     * ```ts
     * try {
     *     const entry = await terminal.interactions.createEntry({
     *         value: 'Starting...'
     *     });
     * } catch (error) {
     *     console.error('Unable to create terminal entry:', error);
     * }
     * ```
     *
     * @param entryOptions - Initial configuration for the terminal entry.
     * @param logOptions - Optional configuration for logging the initial value.
     * @returns Promise resolving to the created terminal entry, or rejecting if
     *     the entry cannot be created.
     *
     * @since 1.0.0
     */
    createEntry(
        entryOptions: TerminalCellOptions,
        logOptions?: TerminalCellLogOptions
    ): Promise<TerminalCell> {
        this.#_ensureScreenInitialized();

        return new Promise<TerminalCell>((resolve, reject) => {
            const task: TerminalCellTask = {
                priority: 1,
                type: 'logging',
                action: () => {
                    return ct.screenEngine.create(entryOptions, 'external')
                },
                onResolve: (entry) => {
                    if (logOptions?.log === true) {
                        const level = logOptions.level ?? 'info';
                        this.#_cellsLogger(entry.value, { log: true, level });
                    }

                    TerminalCell.attachLogger(entry, this.#_cellsLogger);
                    resolve(entry)
                },
                onReject: reject
            }

            ct.queue.addTask(task);
        });
    }
}

export default ZexiTerminalInteractionsCore;