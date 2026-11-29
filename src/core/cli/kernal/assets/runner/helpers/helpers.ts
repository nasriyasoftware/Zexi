import { normalizeName } from "../../../utils/utils";
import type { OptionID } from "../../../types/types";
import type { TokensParser } from "./tokens.parser";
import type { CLIOptionToken, ConstructedOption, OptionsConstructionsResult } from "../types";

/**
 * Construct Options Index from Parsed Tokens
 * ------------------------------------------
 *
 * Normalizes one command's parse output from a flat {@link CLIOptionToken}
 * array into a record keyed by the normalized option identifier, ready for
 * lookup during the runner's typed-option-construction phase.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * The parser emits a flat array of {@link CLIOptionToken}s — one entry per
 * recognized option token. The runner's option-construction phase needs to
 * look up whether a declared option's canonical name or abbreviation was
 * supplied, which requires key-based access. This function bridges the gap by
 * delegating to {@link constructOption} for each token and aggregating the
 * results into a single {@link OptionsConstructionsResult} record.
 *
 * ---------------------------------------------------------------------
 * 🔷 NORMALIZATION
 * ---------------------------------------------------------------------
 *
 * Each token's `name` is passed through `normalizeName()` to produce the
 * lookup key. This includes:
 *
 * - Long option names (`--name`) → normalized canonical name
 * - Short option abbreviations (`-x`) → normalized single character
 * - Unknown options → normalized parsed identifier
 *
 * ---------------------------------------------------------------------
 * 🔷 PROVENANCE RETENTION
 * ---------------------------------------------------------------------
 *
 * The originating token's `raw` text is preserved on each constructed option
 * so downstream diagnostics (unknown-option warnings, error messages) can
 * reference the exact user-supplied token.
 *
 * ---------------------------------------------------------------------
 * 🔷 NEGATION DEFAULTING
 * ---------------------------------------------------------------------
 *
 * The parser omits `negated` on ordinary tokens (only `--no-<name>` matches
 * set it to `true`). {@link constructOption} normalizes the field to a
 * definite boolean (`false` when omitted) so the runner's downstream logic
 * never has to handle `undefined`.
 *
 * ---------------------------------------------------------------------
 * 🔷 ERROR ANNOTATION
 * ---------------------------------------------------------------------
 *
 * If `normalizeName()` throws for a malformed token (e.g., a name that
 * normalizes to an empty string), {@link constructOption} annotates the
 * error's `.message` with the originating raw token before re-throwing,
 * preserving the context needed to diagnose the input.
 *
 * @param optionsTokens The flat array of option tokens parsed for one
 * command by {@link TokensParser.parseFor}.
 * @returns A record keyed by the normalized option identifier, with each
 * entry carrying the constructed option's normalized id, raw value, raw
 * token text, and negation flag.
 * @throws {Error} Propagated from `normalizeName()` when a token name cannot
 * be normalized. The error's `.message` is annotated with the originating
 * raw token before re-throwing.
 * @since 1.0.0
 */
export function constructOptions(optionsTokens: CLIOptionToken[]): OptionsConstructionsResult {
    const options: OptionsConstructionsResult = {};

    for (const option of optionsTokens) {
        const constructedOption = constructOption(option);
        options[constructedOption.id] = constructedOption;
    }

    return options;
}

/**
 * Construct One Normalized Option Entry
 * -------------------------------------
 *
 * Internal helper called by {@link constructOptions} for each parsed token.
 * Normalizes the token's name, defaults the `negated` field to a definite
 * boolean, and returns the {@link ConstructedOption} record.
 *
 * ---------------------------------------------------------------------
 * 🔷 NORMALIZATION
 * ---------------------------------------------------------------------
 *
 * `option.name` is passed through `normalizeName()` to produce the `id`
 * field. This is the key used to look up the option in the declaring
 * command's option set during the runner's typed-option-construction phase.
 *
 * ---------------------------------------------------------------------
 * 🔷 NEGATION DEFAULTING
 * ---------------------------------------------------------------------
 *
 * The parser omits `negated` on ordinary tokens; only recognized `--no-<name>`
 * matches set it to `true`. This helper normalizes the field to a definite
 * boolean (`false` when omitted) so downstream consumers never handle
 * `undefined`.
 *
 * ---------------------------------------------------------------------
 * 🔷 PROVENANCE RETENTION
 * ---------------------------------------------------------------------
 *
 * The originating token's `raw` text is forwarded unchanged onto the
 * constructed option's `raw` field for downstream diagnostics.
 *
 * ---------------------------------------------------------------------
 * 🔷 GENERIC PARAMETER
 * ---------------------------------------------------------------------
 *
 * The optional generic parameter `T` defaults to {@link CLIOptionToken} and
 * is forwarded to {@link ConstructedOption}. This preserves narrower token
 * shapes when needed; the `raw` and `value` fields are derived from `T`
 * rather than fixed.
 *
 * ---------------------------------------------------------------------
 * 🔷 ERROR ANNOTATION
 * ---------------------------------------------------------------------
 *
 * If `normalizeName()` throws, the error's `.message` is annotated with the
 * originating raw token (`Input: <raw>`) before re-throwing. The annotation
 * preserves the input context needed to diagnose malformed tokens without
 * losing the original error information.
 *
 * ---------------------------------------------------------------------
 * 🔷 INVARIANT: NO OVERRIDE
 * ---------------------------------------------------------------------
 *
 * Each constructed option is stored at its own normalized `id` in the
 * parent record. When both a long name and its abbreviation are supplied for
 * the same option, they may normalize to different keys; the runner resolves
 * the precedence at lookup time by checking the canonical name first.
 *
 * @param option One option token parsed by {@link TokensParser}.
 * @returns A {@link ConstructedOption} with normalized `id`, forwarded
 * `value` and `raw`, and defaulted `negated` boolean.
 * @throws {Error} Propagated from `normalizeName()` when the token name
 * cannot be normalized. The error's `.message` is annotated with the
 * originating raw token before re-throwing.
 * @since 1.0.0
 */
function constructOption<T extends CLIOptionToken>(option: T): ConstructedOption<T> {
    try {
        const key = normalizeName<OptionID>(option.name);
        return {
            id: key,
            value: option.value,
            raw: option.raw,
            negated: typeof option.negated === 'boolean' ? option.negated : false
        }
    } catch (error) {
        if (error instanceof Error) {
            error.message = `${error.message} | Input: ${option.raw}`;
        }

        throw error;
    }
}