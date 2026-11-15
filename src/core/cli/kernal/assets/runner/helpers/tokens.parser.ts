/**
 * Incremental, command-aware parser for a shared argv token stream.
 *
 * This parser handles option tokens for one command at a time; it does not
 * resolve command names or construct typed option data. The caller supplies
 * the current command to {@link parseFor}, allowing option lookup to use that
 * command's declarations while command traversal is still in progress.
 *
 * While traversing static commands, parsing stops at the first ordinary token
 * and retains it as {@link nextWord} for command resolution. After entering a
 * non-delegating dynamic command, ordinary tokens are collected as dynamic
 * arguments instead, while option parsing continues until `--`. A dynamic
 * delegator leaves command words available for its delegated application.
 *
 * Long options use their declared names when a definition is found. Short
 * options retain the supplied abbreviation so the runner can distinguish
 * explicit names from abbreviations when resolving repeated inputs. Explicit
 * non-boolean values remain raw strings here; boolean flags produce boolean
 * values. The runner later applies the declared data type and builds typed
 * option data. Unknown options are returned rather than rejected so the runner
 * can report them in the context of the selected command.
 *
 * @module runner/helpers/tokens.parser
 * @since 1.0.0
 */
import TokensPointer from "../context/tokens.pointer";
import CLICommand from "../../command/core/cli.command";
import { normalizeName } from "../../../utils/utils";
import type { OptionID } from "../../../types/types";
import type { CommandMode } from "../../command/types";
import type { TokensParsingResult } from "../types";

/**
 * Parses option and post-break tokens for the current command target.
 *
 * The parser and runner share one {@link TokensPointer}. Every option token
 * consumed here advances that pointer. When an ordinary word is reached, the
 * parser consumes it once and exposes it through {@link nextWord}. When the
 * runner matches that word, parsing for the matched command clears the pending
 * state without advancing the pointer again. For a dynamic target, ordinary
 * tokens are returned in `args.dynamic` instead of becoming pending words.
 */
export class TokensParser {
    /** Shared cursor over the raw CLI tokens. */
    readonly #_pointer: TokensPointer;

    /**
     * First consumed ordinary token not yet resolved by the runner.
     *
     * This is intentionally separate from the pointer: the token has already
     * been consumed from the underlying stream.
     */
    #_nextWord?: string;

    /**
     * Parsing state shared across command targets in one invocation.
     *
     * `reachedBreakpoint` prevents later commands from attempting to resume
     * option parsing after `--`. `terminatedByDynamicCommand` changes ordinary
     * token handling after a non-delegating dynamic target has been reached.
     */
    readonly #_flags = {
        reachedBreakpoint: false,
        terminatedByDynamicCommand: false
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

    /** Token classification and command-local option lookup routines. */
    readonly #_helpers = {
        /**
         * Looks up an option name or abbreviation in the current command.
         *
         * Names are normalized before lookup. Ancestor command definitions are
         * not searched here; the runner decides which command is current for
         * each call to {@link parseFor}.
         *
         * @param cmd Command whose local option definitions apply.
         * @param name Name or abbreviation parsed from the token.
         * @returns The matching definition, or `null` when it is undeclared.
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
         */
        isOptionToken: (token: string): boolean => {
            return token.startsWith("--") || /^-[a-zA-Z]/.test(token);
        },

        parsers: {
            /**
             * Consumes the remainder of argv after `--` as positional input.
             *
             * The breakpoint token itself has already been consumed by
             * `parseFor`. This routine drains the shared pointer and marks the
             * parser so that later parse attempts fail rather than resume
             * option or command interpretation.
             *
             * @param res Result object for the current parse call.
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
             * Parses one already-consumed long-option token.
             *
             * Declared definitions provide canonical names and value types.
             * A following token is consumed only as a value for a declared
             * non-boolean option and only when it does not have an option
             * prefix. Unknown options retain their name and do not claim a
             * following token.
             *
             * @param token Long-option token already consumed from the pointer.
             * @param cmd Current command whose local definitions apply.
             * @param res Result object for the current parse call.
             * @throws If a declared non-boolean option is negated, or a
             * negated option is assigned an inline value.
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
                        throw new Error(`Option "${negatedDefinition.name}" is not boolean and cannot be negated`);
                    }

                    if (equalsIndex !== -1) {
                        throw new Error(`Negated option "--${optionName}" cannot have a value`);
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
             * Expands one already-consumed short-option token from left to right.
             *
             * Boolean definitions are emitted as flags. The first declared
             * non-boolean definition consumes the rest of the group, an inline
             * value, or the next eligible token as its value, then ends
             * expansion. The emitted option name is the character from the
             * short token, not the definition's canonical name, so the runner
             * can retain whether the user supplied an abbreviation.
             *
             * @param token Short-option token already consumed from the pointer.
             * @param cmd Current command whose local definitions apply.
             * @param res Result object for the current parse call.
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
     * Parses options and ordinary tokens according to the current command mode.
     *
     * Supported forms include:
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
     * Unknown options are preserved with their raw token and name, but do not
     * consume the following token as a value because their data type is
     * unknown. A known non-boolean option with no available value is returned
     * without a `value`; required-value validation belongs to the runner's
     * option-construction phase.
     *
     * For static commands, the first ordinary token is consumed and exposed as
     * `nextWord`, then parsing pauses so the runner can resolve a child command.
     * A non-delegating dynamic command instead collects ordinary tokens into
     * `args.dynamic` and continues recognizing options until `--`. A dynamic
     * delegator does not enter that mode because its remaining words belong to
     * the delegated application's command tree.
     *
     * The returned `args` object keeps dynamic loose arguments separate from
     * post-break positional arguments. The runner combines those collections
     * when it creates the dynamic command context.
     *
     * @param cmd Command whose option names, abbreviations, and data types are
     * used to interpret this portion of the stream.
     * @returns Parsed option tokens, dynamic arguments, and post-break
     * positional arguments.
     * @throws If a declared non-boolean option is negated, or a negated option
     * is also supplied with an explicit value. Also throws if parsing is
     * attempted after the `--` breakpoint has already been reached.
     * @since 1.0.0
     */
    parseFor(cmd: CLICommand<CommandMode>) {
        const parsers = this.#_helpers.parsers;
        const flags = this.#_flags;

        if (flags.reachedBreakpoint) {
            throw new Error('Invariant violation: attempting to parse CLI for a command after a breakpoint');
        }

        if (cmd.mode === 'dynamic' && !cmd.delegation.assigned) {
            flags.terminatedByDynamicCommand = true;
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

            if (flags.terminatedByDynamicCommand) {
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