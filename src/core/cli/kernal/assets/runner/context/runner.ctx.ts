import TokensPointer from "./tokens.pointer";
import CLIRuntimeError from "../../../utils/runtime.error";
import CLICommand from "../../commands/core/assets/cli.command";
import type { AppRunner } from "../app.runner";
import type { AppRunnerCTXData } from "./types";
import type { OptionData } from "../../option/option.data";
import type { CommandContextOptions } from "../../commands/core/types";
import type { CLICommandManager } from "../../commands/core/assets/cli.cmd.manager";

/**
 * Runner Invocation Context
 * -------------------------
 *
 * Shared, mutable invocation state owned by {@link AppRunner} for the duration
 * of one `process.argv` resolution-and-execution cycle.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * The context is the single shared state surface between the runner, the
 * incremental token parser, and the lifecycle handler queue. It keeps:
 *
 * - the frozen raw argv token stream
 * - the original root application command
 * - a single {@link TokensPointer} shared with the parser
 * - accumulators populated as traversal proceeds: resolved command words,
 *   typed option data, and post-`--` positional arguments
 * - the invocation-wide {@link CLIRuntimeError} slot used by the handler
 *   queue's failure channel
 *
 * ---------------------------------------------------------------------
 * 🔷 SHARED CURSOR MODEL
 * ---------------------------------------------------------------------
 *
 * The token pointer is the only cursor over the raw argv. The parser advances
 * it; the runner reads its pending word to decide the next descent step. No
 * component keeps its own index into the token stream.
 *
 * ---------------------------------------------------------------------
 * 🔷 ACCUMULATOR SEMANTICS
 * ---------------------------------------------------------------------
 *
 * `words`, `options`, and `argsAfterBreak` are mutable arrays/maps owned by
 * the runner. Each is appended to as a new command target is parsed:
 *
 * - `words` — receives a command word only after the current target recognizes
 *   it as a child.
 * - `options` — receives typed {@link OptionData} for every option of every
 *   parsed target (later definitions override earlier ones on name collision).
 * - `argsAfterBreak` — receives every token after `--`, exactly once.
 *
 * ---------------------------------------------------------------------
 * 🔷 IMMUTABILITY
 * ---------------------------------------------------------------------
 *
 * The raw argv is frozen at construction. The token pointer is initialized
 * over the same array. The accumulators are intentionally mutable; snapshots
 * handed to handlers are copied by {@link AppRunner} before delivery.
 *
  * ---------------------------------------------------------------------
 * 🔷 ERROR CHANNEL
 * ---------------------------------------------------------------------
 *
 * The `error` slot is the single sink for failures captured during the
 * invocation's execution pipeline. It stores the first accepted `Error`
 * and enforces a single-error invariant: subsequent assignments throw.
 *
 * The runner reads this value after the handler queue drains and propagates
 * the captured failure.
 *
 * @since 1.0.0
 */
export class AppRunnerContext {
    /**
     * Frozen raw CLI tokens, excluding the executable and script path.
     *
     * Captured as `process.argv.slice(2)` by {@link AppRunner}'s constructor
     * and frozen here so the invocation's input cannot change during parsing.
     * Exposed read-only via {@link AppRunnerContext.raw}.
     *
     * @since 1.0.0
     */
    readonly #_raw: readonly string[];

    /**
     * Original root application command.
     *
     * Set once at construction and never replaced. Delegator proxies do not
     * swap the root: the walker descends into a delegator target's command
     * tree directly via {@link CLICommandManager.find}, and the target app's
     * `onRun` is fired as a `proxy_run` task rather than by re-rooting the
     * context.
     *
     * Exposed via {@link AppRunnerContext.root}.
     *
     * @since 1.0.0
     */
    readonly #_rootCMD: CLICommand<'static'>;

    /**
     * Shared cursor over {@link #_raw}; the parser advances this pointer.
     *
     * The single source of truth for traversal position. Both the parser
     * (which exposes the pending word) and the runner (which reads that word
     * to decide descent) operate on this same cursor.
     *
     * Exposed via {@link AppRunnerContext.pointer}.
     *
     * @since 1.0.0
     */
    readonly #_pointer: TokensPointer;

    /**
     * Typed options accumulated as each command target is parsed.
     *
     * A {@link CommandContextOptions} map keyed by option name. Each parsed
     * target's options are merged in; on name collision, the later definition
     * overrides the earlier one.
     *
     * Exposed via {@link AppRunnerContext.options}.
     *
     * @since 1.0.0
     */
    readonly #_options: CommandContextOptions = new Map();

    /**
     * Positional arguments collected after the `--` option break.
     *
     * Appended to exactly once per `--` occurrence. These tokens are never
     * interpreted as options or command words.
     *
     * Exposed via {@link AppRunnerContext.argsAfterBreak}.
     *
     * @since 1.0.0
     */
    readonly #_argsAfterBreak: string[] = [];

    /**
     * Command words successfully matched during traversal.
     *
     * A word is appended only after the current target recognizes it as a
     * child command. The array therefore represents the resolved path, not
     * every ordinary token in the input.
     *
     * Exposed via {@link AppRunnerContext.words}.
     *
     * @since 1.0.0
     */
    readonly #_words: string[] = [];

    /**
     * Invocation-wide error captured during execution.
     *
     * `undefined` until a failure is assigned. Once set, the error is exposed
     * through {@link AppRunnerContext.error}. The setter enforces the
     * single-error invariant.
     *
     * @since 1.0.0
     */
    #_error?: Error;

    /**
     * Creates invocation state and a pointer over the raw argument tokens.
     *
     * ---------------------------------------------------------------------
     * 🔷 INPUT FREEZING
     * ---------------------------------------------------------------------
     *
     * `input.raw` is frozen in place and used as the pointer's token source.
     * This prevents the invocation's raw input from changing during parsing,
     * which would corrupt the shared cursor's position semantics.
     *
     * ---------------------------------------------------------------------
     * 🔷 POINTER OWNERSHIP
     * ---------------------------------------------------------------------
     *
     * The pointer is constructed over the same (now-frozen) array and is the
     * single cursor shared with the parser for the lifetime of the
     * invocation.
     *
     * @param input Root application and raw CLI tokens for this invocation.
     * @since 1.0.0
     */
    constructor(input: AppRunnerCTXData) {
        this.#_rootCMD = input.appCMD;
        this.#_raw = Object.freeze(input.raw);

        this.#_pointer = new TokensPointer(input.raw);
    }

    /**
     * Gets the original root application command.
     *
     * Stable for the lifetime of the invocation. Delegator proxies do not
     * replace the root; the walker enters a delegator target's command tree
     * via {@link CLICommandManager.find} and fires the target's `onRun` as a
     * queued task without re-rooting the context.
     *
     * @returns The invocation's root command.
     * @since 1.0.0
     */
    get root(): CLICommand<'static'> { return this.#_rootCMD; }

    /**
     * Gets the shared pointer to the current position in raw argv tokens.
     *
     * The parser and the dynamic-command context builder use this same
     * pointer. Its position is after all tokens already parsed or consumed as
     * pending command words.
     *
     * @returns The invocation token pointer.
     * @since 1.0.0
     */
    get pointer(): TokensPointer { return this.#_pointer; }

    /**
     * Gets the typed options accumulated during command traversal.
     *
     * The runner merges options parsed for each current target into this map.
     * Because the map is shared across the whole invocation (including
     * traversal into delegator target trees), values parsed before a
     * delegator match remain available to the delegator's own handlers.
     *
     * @returns The mutable option-data map owned by this invocation.
     * @since 1.0.0
     */
    get options(): CommandContextOptions { return this.#_options; }

    /**
     * Gets the positional tokens collected after the `--` option break.
     *
     * These tokens are no longer interpreted as options or command words.
     * They are surfaced to handlers as `args.positional` (and as part of
     * `args.all` for dynamic commands).
     *
     * @returns The mutable post-break argument list.
     * @since 1.0.0
     */
    get argsAfterBreak(): string[] { return this.#_argsAfterBreak; }

    /**
     * Gets the command words successfully matched so far.
     *
     * A pending word is added only after the current command recognizes it as
     * a child command. The array therefore represents the resolved path, not
     * every ordinary token in the input.
     *
     * @returns The mutable resolved-command path.
     * @since 1.0.0
     */
    get words(): string[] { return this.#_words; }

    /**
     * Gets the original CLI tokens as a readonly array.
     *
     * Frozen at construction; the returned reference is the same array used
     * as the token pointer's source.
     *
     * @returns The raw arguments captured when the runner was constructed.
     * @since 1.0.0
     */
    get raw(): readonly string[] { return this.#_raw; }

    /**
     * Gets the invocation-wide error, if any.
     *
     * `undefined` until a failure has been captured during the invocation.
     * The stored error is propagated by {@link AppRunner.run} after the
     * execution pipeline has finished processing.
     *
     * @returns The captured error, or `undefined` if no error has occurred.
     * @since 1.0.0
     */
    get error(): Error | undefined { return this.#_error; }

    /**
     * Sets the invocation-wide error.
     *
     * Stores an {@link Error} captured during the invocation's execution.
     *
     * ---------------------------------------------------------------------
     * 🔷 SINGLE-ERROR INVARIANT
     * ---------------------------------------------------------------------
     *
     * Only one error may be stored during an invocation. Attempting to assign
     * another error after one has already been stored throws an invariant
     * violation error.
     *
     * ---------------------------------------------------------------------
     * 🔷 TYPE VALIDATION
     * ---------------------------------------------------------------------
     *
     * Rejects values that are not instances of {@link Error}, preventing
     * arbitrary thrown values from entering the context's error channel.
     *
     * @param err The error captured during execution.
     * @throws {Error} If an error has already been assigned.
     * @throws {TypeError} If the supplied value is not an {@link Error}.
     * @since 1.0.0
     */
    set error(err: Error) {
        if (this.#_error) {
            if (this.#_error) {
                throw new Error('Invariant violation: A runtime error has already been set on the context')
            }
        }

        if (!(err instanceof Error)) {
            throw new TypeError(`Expected the runtime error to be an instance of "Error", but instead got ${typeof err}`);
        }

        this.#_error = err;
    }
}

export default AppRunnerContext;