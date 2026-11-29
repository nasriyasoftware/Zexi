import TokensPointer from "../context/tokens.pointer";
import CLICommand from "../../commands/core/assets/cli.command";
import CLIRuntimeError from "../../../utils/runtime.error";
import { normalizeName } from "../../../utils/utils";
import type { OptionID } from "../../../types/types";
import type { CommandMode } from "../../commands/core/types";
import type { TokensParsingResult } from "../types";

/**
 * Incremental, Command-Aware Token Parser
 * ---------------------------------------
 *
 * Parses option and post-break tokens for one command at a time over a shared
 * argv cursor, without resolving command names or constructing typed option
 * data. The caller (the runner) supplies the current command to
 * {@link TokensParser.parseFor}, so option lookup uses that command's
 * declarations while command traversal is still in progress.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * The parser is the single consumer of the shared {@link TokensPointer}
 * during option parsing. It advances the pointer as it consumes option
 * tokens, option values, command words, and post-break arguments. The runner
 * reads the parser's {@link TokensParser.nextWord} to decide the next descent
 * step and calls {@link TokensParser.parseFor} again against the matched
 * command to continue.
 *
 * The parser does NOT:
 *
 * - resolve command words against a command tree (the runner does that)
 * - coerce values to declared data types (the runner's option-construction
 *   phase does that)
 * - reject unknown options (it returns them so the runner can report them in
 *   the context of the selected command)
 *
 * ---------------------------------------------------------------------
 * 🔷 SHARED CURSOR MODEL
 * ---------------------------------------------------------------------
 *
 * The parser and the runner share one {@link TokensPointer}. Every option
 * token consumed here advances that pointer. When an ordinary word is
 * reached, the parser consumes it once and exposes it through
 * {@link TokensParser.nextWord}. When the runner matches that word,
 * parsing for the matched command clears the pending state without advancing
 * the pointer again.
 *
 * ---------------------------------------------------------------------
 * 🔷 PARSING MODEL
 * ---------------------------------------------------------------------
 *
 * Ordinary-token handling is decided per-call from the current command's
 * mode:
 *
 * - Static command → the first ordinary token is consumed and exposed as
 *   {@link TokensParser.nextWord}, then parsing pauses so the runner can
 *   resolve a child command.
 *
 * - Dynamic command → ordinary tokens are collected into `args.dynamic`
 *   instead, while option parsing continues until `--`.
 *
 * Tokens after `--` are always positional and are returned in
 * `args.afterBreak`; no later token can be interpreted as an option or
 * command word.
 *
 * ---------------------------------------------------------------------
 * 🔷 TOKEN CLASSIFICATION
 * ---------------------------------------------------------------------
 *
 * - `--` → breakpoint; drain the rest of argv as positional input.
 * - `--name`, `--name=value`, `--no-name` → long option (see
 *   {@link #_helpers.parsers.startsWithDoubleDash}).
 * - `-x`, `-abc`, `-o=value`, `-ovalue` → short option group (see
 *   {@link #_helpers.parsers.shortGroups}).
 * - Anything else → ordinary token: either a pending command word (static
 *   mode) or a dynamic argument (dynamic mode).
 *
 * ---------------------------------------------------------------------
 * 🔷 OPTION RECOGNITION
 * ---------------------------------------------------------------------
 *
 * Long options use their declared canonical names when a definition is found;
 * unknown long options retain the parsed name. Short options retain the
 * supplied abbreviation character so the runner can distinguish explicit
 * names from abbreviations when resolving repeated inputs.
 *
 * Explicit non-boolean values remain raw strings here; boolean flags produce
 * boolean values. The runner later applies the declared data type and builds
 * typed option data.
 *
 * `--no-<name>` is recognized as negation only when the positive name is
 * declared as a boolean option; otherwise it falls through as an ordinary
 * unknown option.
 *
 * ---------------------------------------------------------------------
 * 🔷 UNKNOWN OPTION HANDLING
 * ---------------------------------------------------------------------
 *
 * Unknown options are preserved with their raw token and name, but do not
 * consume the following token as a value because their data type is unknown.
 * The runner's option-construction phase reports them as warnings in the
 * context of the selected command.
 *
 * ---------------------------------------------------------------------
 * 🔷 ERROR MODEL
 * ---------------------------------------------------------------------
 *
 * Two error categories originate here:
 *
 * - User-input errors (invalid negation, negation with an inline value) are
 *   thrown as {@link CLIRuntimeError} with an `[option:<reason>]` tag and the
 *   human-readable {@link Error} as `cause`. These propagate to the runner's
 *   caller as runtime errors.
 *
 * - Internal invariant violations (parsing after the `--` breakpoint) are
 *   thrown as plain {@link Error}. These signal a bug in the runner's
 *   traversal logic, not user input, and are not classified as runtime
 *   errors.
 *
 * ---------------------------------------------------------------------
 * 🔷 STATE MANAGEMENT
 * ---------------------------------------------------------------------
 *
 * One invocation-wide flag survives across {@link TokensParser.parseFor}
 * calls:
 *
 * - `reachedBreakpoint` — set once `--` is consumed; later parse attempts
 *   throw rather than resume option interpretation.
 *
 * The pending word (`#_nextWord`) is per-parse state: it is cleared at the
 * start of each {@link TokensParser.parseFor} call so the runner can drive
 * descent without stale pending tokens.
 *
 * @since 1.0.0
 */
export class TokensParser {
    /**
     * Shared cursor over the raw CLI tokens.
     *
     * Advanced by this parser as it consumes options, option values, command
     * words, and post-break arguments. The same pointer is read by the runner
     * to coordinate descent.
     *
     * @since 1.0.0
     */
    readonly #_pointer: TokensPointer;

    /**
     * First consumed ordinary token not yet resolved by the runner.
     *
     * This is intentionally separate from the pointer: the token has already
     * been consumed from the underlying stream. The runner reads this value to
     * decide whether to descend into a child command; when it does, the next
     * {@link TokensParser.parseFor} call clears it.
     *
     * @since 1.0.0
     */
    #_nextWord?: string;

    /**
     * Parsing state shared across command targets in one invocation.
     *
     * `reachedBreakpoint` prevents later commands from attempting to resume
     * option parsing after `--` has been consumed.
     *
     * @since 1.0.0
     */
    readonly #_flags = {
        reachedBreakpoint: false
    }

    /**
     * Creates a parser over an existing token pointer.
     *
     * The parser does not copy or own the token array; it advances the supplied
     * pointer as it consumes options, option values, command words, and
     * post-break arguments.
     *
     * @param pointer Shared pointer for the invocation's raw argv tokens.
     * @since 1.0.0
     */
    constructor(pointer: TokensPointer) {
        this.#_pointer = pointer;
    }

    /**
     * Token Classification and Option Lookup Routines
     * ------------------------------------------------
     *
     * Internal helpers grouped by concern: command-local option lookup and
     * token-shape heuristics used to decide whether a following token may be
     * consumed as an option value.
     *
     * Every member closes over the parser instance and shares {@link #_pointer}.
     *
     * @since 1.0.0
     */
    readonly #_helpers = {
        /**
         * Looks up an option name or abbreviation in the current command.
         *
         * Names are normalized before lookup. Ancestor command definitions are
         * not searched here; the runner decides which command is current for
         * each call to {@link TokensParser.parseFor}.
         *
         * @param cmd Command whose local option definitions apply.
         * @param name Name or abbreviation parsed from the token.
         * @returns The matching definition, or `null` when it is undeclared.
         * @since 1.0.0
         */
        findOption: (cmd: CLICommand<CommandMode>, name: string) => {
            const normalized = normalizeName<OptionID>(name);
            return cmd.options.find([normalized]);
        },

        /**
         * Identifies tokens that should not be consumed as an option value.
         *
         * The heuristic recognizes `--...` and short-option-shaped `-letter`
         * tokens. Other tokens, including negative numbers such as `-5`, may
         * be consumed as values.
         *
         * @param token Token to inspect.
         * @returns Whether the token has an option prefix.
         * @since 1.0.0
         */
        isOptionToken: (token: string): boolean => {
            return token.startsWith("--") || /^-[a-zA-Z]/.test(token);
        },

        /**
         * Token-Shape Parsers
         * -------------------
         *
         * One routine per recognized token prefix: the `--` breakpoint, long
         * options (`--...`), and short-option groups (`-...`). Each receives
         * the already-consumed token, the current command, and the in-progress
         * result object to populate.
         *
         * @since 1.0.0
         */
        parsers: {
            /**
             * Consume the Remainder of argv After `--`
             * -----------------------------------------
             *
             * Drains the shared pointer into `args.afterBreak` and marks the
             * parser so that later parse attempts fail rather than resume
             * option or command interpretation.
             *
             * The breakpoint token itself has already been consumed by
             * {@link TokensParser.parseFor} before this routine is called.
             *
             * ---------------------------------------------------------------------
             * 🔷 POST-BREAK SEMANTICS
             * ---------------------------------------------------------------------
             *
             * No later token can be interpreted as an option or command word.
             * The drained tokens are positional input for whichever command is
             * the final target.
             *
             * @param res Result object for the current parse call.
             * @since 1.0.0
             */
            breakpoint: (res: TokensParsingResult): void => {
                /*
                 * The break is consumed once, then the rest of argv is copied
                 * verbatim. No later token can be interpreted as an option or
                 * command word.
                 */
                while (this.#_pointer.hasNext()) {
                    res.args.afterBreak.push(this.#_pointer.next()!);
                }

                this.#_flags.reachedBreakpoint = true;
                return;
            },

            /**
             * Parse One Long-Option Token
             * ---------------------------
             *
             * Handles `--name`, `--name=value`, and declared boolean negations
             * `--no-name` for one already-consumed long-option token.
             *
             * ---------------------------------------------------------------------
             * 🔷 NEGATION HANDLING
             * ---------------------------------------------------------------------
             *
             * `--no-<name>` is recognized as negation only when the positive
             * name is declared as a boolean option. Otherwise it falls through
             * as an ordinary unknown option.
             *
             * A declared non-boolean option cannot be negated; doing so throws
             * a {@link CLIRuntimeError}. A negated option cannot also carry an
             * inline `=value`; doing so throws a {@link CLIRuntimeError}.
             *
             * ---------------------------------------------------------------------
             * 🔷 VALUE CONSUMPTION
             * ---------------------------------------------------------------------
             *
             * - Inline `=value` is kept as a raw string for the runner's typed
             *   conversion.
             * - A declared boolean flag is complete without looking at the next
             *   token.
             * - A declared non-boolean option consumes the next token as its
             *   value only when that token does not resemble another option;
             *   otherwise the option is returned without a `value` and the
             *   runner's required-value validation handles the gap.
             * - An unknown option never consumes a following token, because its
             *   data type is unknown.
             *
             * @param token Long-option token already consumed from the pointer.
             * @param cmd Current command whose local definitions apply.
             * @param res Result object for the current parse call.
             * @throws {CLIRuntimeError} If a declared non-boolean option is
             * negated, or a negated option is assigned an inline value.
             * @since 1.0.0
             */
            startsWithDoubleDash: (
                token: string,
                cmd: CLICommand<CommandMode>,
                res: TokensParsingResult
            ): void => {
                const pointer = this.#_pointer;
                const { findOption, isOptionToken } = this.#_helpers;

                /*
                 * Split on only the first equals sign so values containing
                 * additional equals signs remain intact.
                 */
                const option = token.slice(2);
                const equalsIndex = option.indexOf("=");
                const optionName = equalsIndex === -1 ? option : option.slice(0, equalsIndex);
                const negatedName = optionName.startsWith("no-") && optionName.length > 3 ? optionName.slice(3) : null;
                const negatedDefinition = negatedName === null ? null : findOption(cmd, negatedName);

                /*
                 * `--no-` is special only when its positive name is declared.
                 * Otherwise it falls through as an ordinary unknown option.
                 */
                if (negatedDefinition) {
                    if (negatedDefinition.dataType !== "boolean") {
                        throw CLIRuntimeError.create(`Option "${negatedDefinition.name}" can only be used with a boolean option`);
                    }

                    if (equalsIndex !== -1) {
                        throw CLIRuntimeError.create(`Negated option "--${optionName}" cannot have a value`);
                    }

                    res.options.push({
                        name: negatedDefinition.name,
                        value: false,
                        raw: token,
                        negated: true,
                    });

                    return;
                }

                const definition = findOption(cmd, optionName);

                // Inline values are kept raw for the runner's typed conversion.
                if (equalsIndex !== -1) {
                    res.options.push({
                        name: definition?.name ?? optionName,
                        value: option.slice(equalsIndex + 1),
                        raw: token,
                    });

                    return;
                }

                // A boolean flag is complete without looking at the next token.
                if (definition?.dataType === "boolean") {
                    res.options.push({ name: definition.name, value: true, raw: token });
                    return;
                }

                if (definition) {
                    /*
                     * Only consume a separate value when it does not resemble
                     * another option; otherwise leave it for the next parse
                     * iteration.
                     */
                    const next = pointer.peek();

                    if (next !== undefined && !isOptionToken(next)) {
                        pointer.next();
                        res.options.push({ name: definition.name, value: next, raw: token });
                    } else {
                        res.options.push({ name: definition.name, raw: token });
                    }
                } else {
                    res.options.push({ name: optionName, raw: token });
                }

                return;
            },

            /**
             * Expand One Short-Option Group
             * -----------------------------
             *
             * Expands one already-consumed short-option token from left to
             * right: `-x`, grouped flags `-abc`, attached values `-o=value` or
             * `-ovalue`.
             *
             * ---------------------------------------------------------------------
             * 🔷 EXPANSION RULES
             * ---------------------------------------------------------------------
             *
             * Boolean definitions are emitted as flags. The first declared
             * non-boolean definition consumes the rest of the group, an inline
             * value, or the next eligible token as its value, then ends
             * expansion.
             *
             * The emitted option name is the character from the short token,
             * not the definition's canonical name, so the runner can retain
             * whether the user supplied an abbreviation.
             *
             * ---------------------------------------------------------------------
             * 🔷 VALUE ELIGIBILITY
             * ---------------------------------------------------------------------
             *
             * A separate next token is consumed as a value only when it does
             * not resemble another option (per {@link #_helpers.isOptionToken}).
             *
             * @param token Short-option token already consumed from the pointer.
             * @param cmd Current command whose local definitions apply.
             * @param res Result object for the current parse call.
             * @since 1.0.0
             */
            shortGroups: (
                token: string,
                cmd: CLICommand<CommandMode>,
                res: TokensParsingResult
            ): void => {
                const pointer = this.#_pointer;
                const { findOption, isOptionToken } = this.#_helpers;

                /*
                 * Short groups are expanded from left to right. Boolean
                 * definitions contribute flags; the first value-taking
                 * definition owns the remainder of the group or the next
                 * eligible token, then ends group expansion.
                 */
                const option = token.slice(1);
                const equalsIndex = option.indexOf("=");
                const names = equalsIndex === -1 ? option : option.slice(0, equalsIndex);
                const inlineValue = equalsIndex === -1 ? undefined : option.slice(equalsIndex + 1);

                for (let j = 0; j < names.length; j++) {
                    const name = names[j];
                    const definition = findOption(cmd, name);
                    const isLast = j === names.length - 1;

                    if (definition && definition.dataType !== "boolean") {
                        const remainder = names.slice(j + 1);

                        if (remainder.length > 0) {
                            const value = inlineValue === undefined ? remainder : `${remainder}=${inlineValue}`;
                            res.options.push({ name, value, raw: token });
                        } else if (inlineValue !== undefined) {
                            res.options.push({ name, value: inlineValue, raw: token });
                        } else {
                            const next = pointer.peek();
                            if (next !== undefined && !isOptionToken(next)) {
                                pointer.next();
                                res.options.push({ name, value: next, raw: token });
                            } else {
                                res.options.push({ name, raw: token });
                            }
                        }

                        break;
                    }

                    if (isLast && inlineValue !== undefined) {
                        res.options.push({
                            name,
                            value: inlineValue,
                            raw: token,
                        });

                        break;
                    }

                    res.options.push({
                        name,
                        value: true,
                        raw: token,
                    });
                }

                return;
            }
        }
    }

    /**
     * Gets the consumed ordinary token awaiting command resolution.
     *
     * The returned token has already advanced the underlying pointer. It is
     * cleared when the runner starts parsing the matched command.
     *
     * @returns The pending word, or `undefined` if parsing has not paused on one.
     * @since 1.0.0
     */
    get nextWord(): string | undefined { return this.#_nextWord; }

    /**
     * Parse Options and Ordinary Tokens for One Command
     * -------------------------------------------------
     *
     * The main entry point. Consumes tokens from the shared pointer according
     * to the current command's option definitions and mode, populating a
     * {@link TokensParsingResult} with recognized option tokens, dynamic
     * arguments, and post-break positional arguments.
     *
     * ---------------------------------------------------------------------
     * 🔷 SUPPORTED FORMS
     * ---------------------------------------------------------------------
     *
     * - Long options: `--name`, `--name=value`, and declared boolean
     *   negations such as `--no-name`.
     * - Short options: `-x`, grouped flags such as `-abc`, and attached values
     *   such as `-o=value` or `-ovalue`.
     * - A separate value token for declared non-boolean options, provided the
     *   next token does not look like another option.
     * - `--`, after which every remaining token is returned in
     *   `args.afterBreak`.
     *
     * ---------------------------------------------------------------------
     * 🔷 UNKNOWN OPTIONS
     * ---------------------------------------------------------------------
     *
     * Unknown options are preserved with their raw token and name, but do not
     * consume the following token as a value because their data type is
     * unknown. A known non-boolean option with no available value is returned
     * without a `value`; required-value validation belongs to the runner's
     * option-construction phase.
     *
     * ---------------------------------------------------------------------
     * 🔷 ORDINARY TOKEN HANDLING
     * ---------------------------------------------------------------------
     *
     * Decided per-call from the current command's mode:
     *
     * - Static command → the first ordinary token is consumed and exposed as
     *   {@link nextWord}, then parsing pauses so the runner can resolve a child
     *   command.
     *
     * - Dynamic command → ordinary tokens are collected into `args.dynamic`
     *   and option parsing continues until `--`.
     *
     * ---------------------------------------------------------------------
     * 🔷 RESULT ISOLATION
     * ---------------------------------------------------------------------
     *
     * Each call returns a fresh {@link TokensParsingResult} describing only the
     * tokens consumed by that call. The runner combines the per-call results
     * into the invocation-wide accumulators.
     *
     * @param cmd Command whose option names, abbreviations, and data types are
     * used to interpret this portion of the stream.
     * @returns Parsed option tokens, dynamic arguments, and post-break
     * positional arguments.
     * @throws {CLIRuntimeError} If a declared non-boolean option is negated,
     * or a negated option is also supplied with an explicit value (propagated
     * from {@link #_helpers.parsers.startsWithDoubleDash}).
     * @throws {Error} If parsing is attempted after the `--` breakpoint has
     * already been reached. This is an internal invariant violation, not a
 * runtime error.
     * @since 1.0.0
     */
    parseFor(cmd: CLICommand<CommandMode>) {
        const parsers = this.#_helpers.parsers;
        const flags = this.#_flags;

        if (flags.reachedBreakpoint) {
            throw new Error('Invariant violation: attempting to parse CLI for a command after a breakpoint');
        }

        if (this.#_nextWord) {
            this.#_nextWord = undefined;
        }

        // Each result describes only the tokens consumed by this call.
        const res: TokensParsingResult = {
            options: [],
            args: {
                afterBreak: [],
                dynamic: [],
            },
        };

        while (this.#_pointer.hasNext()) {
            const token = this.#_pointer.next()!;

            if (token === "--") {
                parsers.breakpoint(res);
                break;
            }

            if (token.startsWith("--")) {
                parsers.startsWithDoubleDash(token, cmd, res);
                continue;
            }

            if (/^-[a-zA-Z]/.test(token)) {
                parsers.shortGroups(token, cmd, res);
                continue;
            }

            if (cmd.mode === 'dynamic') {
                res.args.dynamic.push(token);
                continue;
            } else {
                this.#_nextWord = token;
                break;
            }
        }

        return res;
    }
}