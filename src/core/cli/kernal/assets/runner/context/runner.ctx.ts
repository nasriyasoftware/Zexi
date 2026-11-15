/**
 * Invocation state used by the incremental v2 command runner.
 *
 * The context keeps the original argv token stream and a single pointer shared
 * with the token parser. As command resolution advances, the runner accumulates
 * matched command words, typed option data, and arguments following `--`.
 * Delegation adds another application root without creating a new token stream,
 * allowing the delegated command tree to continue from the same input position.
 *
 * @module runner/context/runner.ctx.v2
 */
import TokensPointer from "./tokens.pointer";
import type CLICommand from "../../command/core/cli.command";
import type { AppRunnerCTXData } from "./types";
import type { CommandContextOptions } from "../../command/types";

/**
 * Stores shared state for one v2 runner invocation, including delegated runs.
 *
 * The raw argument array is frozen at construction. The token pointer is
 * initialized over that same array and is subsequently advanced by the token
 * parser. Options, resolved command words, and post-break
 * arguments are mutable accumulators owned by the runner.
 */
export class AppRunnerContext {
    /** Frozen raw CLI tokens, excluding the executable and script path. */
    readonly #_raw: readonly string[];

    /** Original root application; delegation does not replace this value. */
    readonly #_rootCMD: CLICommand<'static'>;

    /** Delegated application roots, ordered from first to most recent. */
    readonly #_delegations: CLICommand<'static'>[] = [];

    /** Shared cursor over {@link #_raw}; the parser advances this pointer. */
    readonly #_pointer: TokensPointer;

    /** Typed options accumulated as each command target is parsed. */
    readonly #_options: CommandContextOptions = new Map();

    /** Positional arguments collected after the `--` option break. */
    readonly #_argsAfterBreak: string[] = [];

    /** Command words successfully matched during traversal. */
    readonly #_words: string[] = [];

    /**
     * Creates invocation state and a pointer over the raw argument tokens.
     *
     * `input.raw` is frozen in place and used as the pointer's token source;
     * this prevents the invocation's raw input from changing during parsing.
     *
     * @param input Root application and raw CLI tokens for this invocation.
     */
    constructor(input: AppRunnerCTXData) {
        this.#_rootCMD = input.appCMD;
        this.#_raw = Object.freeze(input.raw);

        this.#_pointer = new TokensPointer(input.raw);
    }

    /**
     * Gets the original root application command.
     *
     * This value remains stable after delegation; use {@link currentApp} to
     * access the application whose command tree is currently being resolved.
     *
     * @returns The invocation's root command.
     */
    get root(): CLICommand<'static'> { return this.#_rootCMD; }

    /**
     * Gets the shared pointer to the current position in raw argv tokens.
     *
     * The parser and dynamic-command context builder use this same pointer.
     * Its position is after all tokens already parsed or consumed as pending
     * command words.
     *
     * @returns The invocation token pointer.
     */
    get pointer(): TokensPointer { return this.#_pointer; }

    /**
     * Gets the application command currently resolving the command path.
     *
     * Before delegation this is the original root. After one or more
     * delegations it is the most recently delegated application.
     *
     * @returns The active application root.
     */
    get currentApp(): CLICommand<'static'> {
        const delegsNum = this.#_delegations.length;
        return delegsNum > 0 ? this.#_delegations[delegsNum - 1] : this.#_rootCMD;
    }

    /**
     * Gets the typed options accumulated during command traversal.
     *
     * The runner merges options parsed for each current target into this map.
     * It is shared across delegated execution so values parsed before
     * delegation remain available.
     *
     * @returns The mutable option-data map owned by this invocation.
     */
    get options(): CommandContextOptions { return this.#_options; }

    /**
     * Gets the positional tokens collected after the `--` option break.
     *
     * These tokens are no longer interpreted as options or command words.
     *
     * @returns The mutable post-break argument list.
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
     */
    get words(): string[] { return this.#_words; }

    /**
     * Gets the original CLI tokens as a readonly array.
     *
     * @returns The raw arguments captured when the runner was constructed.
     */
    get raw(): readonly string[] { return this.#_raw; }

    /**
     * Pushes another application root onto the delegation stack.
     *
     * This changes {@link currentApp} but preserves the root command, token
     * pointer, accumulated options, resolved words, and post-break arguments.
     *
     * @param appCMD Application root that will resolve the remaining tokens.
     */
    delegateTo(appCMD: CLICommand<'static'>) {
        this.#_delegations.push(appCMD);
    }
}

export default AppRunnerContext;