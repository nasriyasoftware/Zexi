export type { default as TerminalCell } from "./screen/tom/cells/terminal.cell";

/**
 * Logging levels supported by Zexi.
 *
 * The levels are ordered from least severe to most severe. The order is
 * significant and is used when determining whether a log event should be
 * printed according to a terminal instance's configured {@link ZexiLogLevel}.
 *
 * The ordering is:
 *
 * `debug` < `info` < `warn` < `error` < `fatal`
 *
 * A terminal configured with a given level prints events at that level or
 * any higher severity level.
 *
 * @since 1.0.0
 */
export const ZEXI_LOG_LEVELS = ['debug', 'info', 'warn', 'error', 'fatal'] as const;

/**
 * A logging severity level supported by Zexi.
 *
 * @see {@link ZEXI_LOG_LEVELS}
 *
 * @since 1.0.0
 */
export type ZexiLogLevel = typeof ZEXI_LOG_LEVELS[number];

/**
 * Selects the renderer used to produce the printable representation of a
 * terminal log value.
 *
 * The selected target affects the representation intended for terminal
 * output. The event's serialized value remains in Zexi's canonical JSON
 * representation regardless of this setting.
 *
 * - `json` — Render the value using the JSON renderer.
 * - `debug` — Render the value using the debug renderer.
 *
 * @since 1.0.0
 */
export type OutputTarget = 'json' | 'debug';

/**
 * Controls the structural layout used by a terminal renderer.
 *
 * - `compact` — Produce a compact representation with minimal whitespace.
 * - `pretty` — Produce a human-readable representation using the renderer's
 *   pretty-printing rules.
 *
 * @since 1.0.0
 */
export type OutputMode = 'compact' | 'pretty';

/**
 * Options controlling how a value is processed by a terminal logging method.
 *
 * These options affect the log operation and its terminal presentation.
 * They do not change the event model itself.
 *
 * @since 1.0.0
 */
export type TerminalLogOptions = {
    /**
     * Selects the renderer used for the printable log representation.
     *
     * When omitted, Zexi uses the debug renderer for `debug()` and the JSON
     * renderer for all other logging methods.
     *
     * @default For `debug()`: `'debug'`.
     * @default For all other log levels: `'json'`.
     *
     * @since 1.0.0
     */
    target?: OutputTarget;

    /**
     * Indicates whether the caller's stack trace should be captured and
     * included with the resulting log event.
     *
     * When enabled, the event contains both the original structured stack
     * trace and its printable representation.
     *
     * @default false
     *
     * @since 1.0.0
     */
    trace?: boolean;

    /**
     * Determines whether the resulting log event should be printed to the
     * terminal screen.
     *
     * Event emission is independent of this option. Setting this to `false`
     * suppresses terminal output while the corresponding log events are
     * still emitted.
     *
     * @default true
     *
     * @since 1.0.0
     */
    print?: boolean;

    /**
     * Determines whether ANSI escape sequences are retained in the rendered
     * log value stored as the event's `value.printable` field.
     *
     * When disabled, the renderer is asked to omit styling and the resulting
     * printable representation is stripped of ANSI escape sequences as a
     * safeguard. This is useful when the caller needs plain text for capture,
     * redirection, or a tool that does not interpret terminal styling.
     *
     * This option does not change the event's original value or canonical
     * serialized value. The event's `value.printable` field reflects this
     * option, so event consumers receive a styled or plain value representation.
     *
     * This is a value-rendering option, not a guarantee that the complete
     * terminal line contains no ANSI sequences. The print path separately
     * applies severity colors to primitive values and metadata, and an
     * included trace is currently rendered with ANSI enabled.
     *
     * The default is calculated from the logging level and input value:
     * ANSI is enabled for debug and info events, and for non-primitive values
     * at every level. Primitive values logged at warn, error, or fatal default
     * to plain output.
     *
     * @default Derived from the log level and whether the input is primitive.
     * @since 1.0.0
     */
    ansi?: boolean;
}

/**
 * Configuration options for a {@link ZexiTerminal} instance.
 *
 * These options configure the behavior of the individual terminal instance.
 * Multiple instances may use different configurations while sharing the
 * underlying terminal screen engine and event emitter.
 *
 * @since 1.0.0
 */
export type ZexiTerminalOptions = {
    /**
     * Minimum severity level that this terminal instance will print.
     *
     * Log events below this level are still created and emitted, but are not
     * printed by this terminal instance.
     *
     * The severity ordering is defined by {@link ZEXI_LOG_LEVELS}.
     *
     * @default `'debug'`
     *
     * @since 1.0.0
     */
    logLevel?: ZexiLogLevel;

    /**
     * Determines whether log metadata is included in the terminal output.
     *
     * When enabled, printed log messages include the event timestamp and
     * uppercase log level before the logged value.
     *
     * This only affects terminal presentation; the event itself always
     * contains its timestamp and log level.
     *
     * @default false
     *
     * @since 1.0.0
     */
    includeMetadata?: boolean;
}

/**
 * Resolved logging configuration shared with a terminal instance's log service.
 *
 * Unlike {@link ZexiTerminalOptions}, these fields are required because the
 * terminal constructor supplies defaults before creating the log service.
 * Each ZexiTerminal instance owns a separate configuration object, while
 * printed output still uses the shared screen engine and event system.
 *
 * @internal
 * @since 1.0.0
 */
export interface ZexiTerminalConfigs {
    /**
     * Minimum log severity printed by the associated terminal instance.
     *
     * Log events below this level are still created and emitted; this value
     * controls only the instance's terminal print threshold.
     *
     * @default 'debug'
     * @since 1.0.0
     */
    logLevel: ZexiLogLevel;
    /**
     * Whether printed log lines include their timestamp and uppercase level.
     *
     * This changes terminal presentation only; emitted log events always
     * retain their timestamp and level fields.
     *
     * @default false
     * @since 1.0.0
     */
    includeMetadata: boolean;
}