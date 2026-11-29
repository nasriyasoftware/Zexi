import type { TokensParser } from "./helpers";
import type { OptionID } from "../../types/types";
import type { OptionData } from "../option/option.data";
import type { AppRunnerContext } from "./context/runner.ctx";

/**
 * CLI Option Token (Raw, Pre-Typed)
 * ---------------------------------
 *
 * One option as recognized from the raw CLI token stream by
 * {@link TokensParser}. This is the pre-typed representation emitted by the
 * parser before the runner applies a command's option definitions to coerce
 * values and build typed {@link OptionData}.
 *
 * ---------------------------------------------------------------------
 * 🔷 IDENTITY MODEL
 * ---------------------------------------------------------------------
 *
 * `name` preserves the identifier used to resolve precedence:
 *
 * - Long option  → uses its declared canonical name when a definition is
 *   found, otherwise the parsed name.
 * - Short option → uses the supplied abbreviation character.
 * - Unknown option → retains the parsed identifier.
 *
 * This lets the runner distinguish explicit long names from abbreviations
 * when both forms appear for the same option, without losing the original
 * token shape.
 *
 * ---------------------------------------------------------------------
 * 🔷 VALUE MODEL
 * ---------------------------------------------------------------------
 *
 * Non-boolean values remain raw strings here. Boolean flags produce `true`
 * (or `false` for recognized `--no-<name>` negations). The runner's
 * option-construction phase is responsible for the final type coercion
 * (`string` / `boolean` / `number` / `date`) and required-value checks.
 *
 * ---------------------------------------------------------------------
 * 🔷 NEGATION
 * ---------------------------------------------------------------------
 *
 * `negated` is set to `true` only when `--no-<name>` matched a declared
 * boolean option. The runner rejects negation on non-boolean options during
 * type construction.
 *
 * ---------------------------------------------------------------------
 * 🔷 PROVENANCE
 * ---------------------------------------------------------------------
 *
 * `raw` retains the original token exactly as it appeared in argv, which is
 * used by the unknown-option warning emitted from
 * `AppRunner.#_helpers.parsing.constructOptions` and by the constructed
 * option's `raw` field for downstream diagnostics.
 *
 * @since 1.0.0
 */
export type CLIOptionToken = {
    /**
     * Identifier used to resolve precedence.
     *
     * For a long option this is the declared canonical name when a definition
     * is found, otherwise the parsed name. For a short option it is the
     * supplied abbreviation character. For an unknown option it is the
     * parsed identifier.
     */
    name: string;

    /**
     * The original token exactly as it appeared in argv.
     *
     * Retained for diagnostics: the unknown-option warning and the
     * constructed option's `raw` field both consume this value.
     */
    raw: string;

    /**
     * Raw value parsed from the token, if any.
     *
     * Non-boolean values remain strings until the runner's
     * option-construction phase coerces them. Boolean flags produce `true`,
     * and recognized `--no-<name>` negations produce `false`. Omitted when
     * no value was supplied and the option's required-value check is
     * deferred to the runner.
     */
    value?: string | boolean;

    /**
     * Whether this token was a recognized `--no-<name>` negation.
     *
     * Set to `true` only when the positive name matched a declared boolean
     * option. Left `undefined` (treated as `false` by the runner) for
     * ordinary options and for unknown `--no-...` tokens.
     */
    negated?: boolean;
}

/**
 * Parsed Input Options (Normalized Index)
 * ----------------------------------------
 *
 * The intermediate representation produced by `constructOptions()` from one
 * command's parse result: a record keyed by the normalized option name or
 * abbreviation, with each entry carrying the originating token's data.
 *
 * ---------------------------------------------------------------------
 * 🔷 LOOKUP MODEL
 * ---------------------------------------------------------------------
 *
 * Keys are {@link OptionID} values produced by `normalizeName()`. The runner
 * uses this record to look up whether a declared option's canonical name or
 * abbreviation was supplied by the user, then applies the declared data type
 * and required/default rules.
 *
 * ---------------------------------------------------------------------
 * 🔷 PRECEDENCE
 * ---------------------------------------------------------------------
 *
 * When both the long name and its abbreviation are supplied for the same
 * option, the long name takes precedence regardless of token order. This is
 * resolved at the runner level by checking the canonical name first.
 *
 * @since 1.0.0
 */
export type OptionsConstructionsResult = Record<OptionID, ConstructedOption>

/**
 * Constructed Option (Normalized Input with Provenance)
 * -----------------------------------------------------
 *
 * The normalized representation of one parsed option token, with the original
 * token's `raw` value retained for diagnostics.
 *
 * ---------------------------------------------------------------------
 * 🔷 NORMALIZATION
 * ---------------------------------------------------------------------
 *
 * `id` is the {@link OptionID} produced by `normalizeName()` from the
 * token's `name`. This is the key used to look up the option in the
 * declaring command's option set.
 *
 * ---------------------------------------------------------------------
 * 🔷 PROVENANCE
 * ---------------------------------------------------------------------
 *
 * `raw` is forwarded from the originating {@link CLIOptionToken.raw} so that
 * downstream diagnostics (unknown-option warnings, error messages) can
 * reference the exact token supplied by the user.
 *
 * ---------------------------------------------------------------------
 * 🔷 GENERIC PARAMETER
 * ---------------------------------------------------------------------
 *
 * The optional generic parameter `T` defaults to {@link CLIOptionToken} and
 * is used to preserve narrower token shapes when needed. The `raw` and
 * `value` fields are derived from `T` rather than fixed.
 *
 * @since 1.0.0
 */
export type ConstructedOption<T extends CLIOptionToken = CLIOptionToken> = {
    /**
     * The normalized identifier used as the lookup key.
     *
     * Produced by `normalizeName()` from the token's `name`.
     */
    id: OptionID;

    /**
     * The originating token's raw text, retained for diagnostics.
     */
    raw: T['raw'];

    /**
     * The raw value parsed from the token, if any.
     *
     * Forwarded unchanged from {@link CLIOptionToken.value}. Coercion to the
     * declared data type is the responsibility of the runner's
     * option-construction phase.
     */
    value: T['value'];

    /**
     * Whether this option was supplied as a `--no-<name>` negation.
     *
     * Normalized to a definite boolean (`false` when the originating token
     * was not a negation, `true` when it was).
     */
    negated: boolean;
}

/**
 * Tokens Parsing Result (One Command-Aware Parse Call)
 * ---------------------------------------------------
 *
 * The output of one {@link TokensParser.parseFor} call. Describes only the
 * tokens consumed by that single call; the runner merges the per-call results
 * into the invocation-wide accumulators on {@link AppRunnerContext}.
 *
 * ---------------------------------------------------------------------
 * 🔷 STRUCTURE
 * ---------------------------------------------------------------------
 *
 * - `options` — option tokens recognized using the current command's local
 *   option definitions. Each entry is a {@link CLIOptionToken}.
 *
 * - `args.dynamic` — ordinary tokens collected after a non-delegating dynamic
 *   command becomes the current target. Option parsing continues from the
 *   same stream until `--`, so a dynamic command may receive both options and
 *   ordinary tokens.
 *
 * - `args.afterBreak` — every token after `--`. These are positional and
 *   are never interpreted as options or command words.
 *
 * ---------------------------------------------------------------------
 * 🔷 ARGUMENT SEPARATION
 * ---------------------------------------------------------------------
 *
 * Dynamic loose arguments are kept separate from post-break positional
 * arguments in this result so the runner can combine them correctly when
 * building the dynamic command's context. The runner's
 * `createContext` helper assembles `args.loose`, `args.positional`, and
 * `args.all` from these two collections.
 *
 * ---------------------------------------------------------------------
 * 🔷 LIFETIME
 * ---------------------------------------------------------------------
 *
 * A fresh instance is created at the start of each `parseFor` call. The
 * runner reads it once, merges its contents into the invocation context, and
 * discards the reference.
 *
 * @since 1.0.0
 */
export interface TokensParsingResult {
    /**
     * Option tokens recognized using the current command's local definitions.
     *
     * Each entry is a {@link CLIOptionToken}. Unknown options are included
     * here so the runner can report them as warnings in the context of the
     * selected command.
     */
    options: CLIOptionToken[];

    /**
     * Argument collections assembled during this parse call.
     *
     * `dynamic` and `afterBreak` are kept separate so the runner can combine
     * them correctly when building the resolved command's context.
     */
    args: {
        /**
         * Tokens after `--`, which remain positional.
         *
         * Never interpreted as options or command words. Drained verbatim
         * from the shared pointer by the breakpoint parser routine.
         */
        afterBreak: string[];

        /**
         * Ordinary tokens belonging to the current dynamic command.
         *
         * Populated only when the current command's mode is `'dynamic'`. For
         * a static command, this array is empty.
         */
        dynamic: string[];
    }
}