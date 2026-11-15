import type { OptionID } from "../../types/types";

/**
 * One option as recognized from the raw CLI token stream.
 *
 * `name` preserves the identifier used to resolve precedence: a long option
 * uses its declared name, while a short option uses its abbreviation. Unknown
 * options keep their parsed identifier. Non-boolean values remain strings
 * until the runner applies the command's option definition.
 */
export type CLIOptionToken = {
    name: string;
    raw: string;
    value?: string | boolean;
    negated?: boolean;
}

/** Parsed input options indexed by normalized option name or abbreviation. */
export type OptionsConstructionsResult = Record<OptionID, ConstructedOption>

/**
 * Normalized option input with its originating token retained for diagnostics.
 */
export type ConstructedOption<T extends CLIOptionToken = CLIOptionToken> = {
    id: OptionID;
    raw: T['raw'];
    value: T['value'];
    negated: boolean;
}

/**
 * Output from one command-aware parser call.
 *
 * `options` contains options recognized using the current command's local
 * definitions. `args.dynamic` contains ordinary tokens collected after a
 * non-delegating dynamic command is reached; options continue to be parsed
 * from the same stream until the breakpoint. `args.afterBreak` contains all
 * tokens after `--`, which are positional and are never parsed as options.
 */
export interface TokensParsingResult {
    options: CLIOptionToken[];
    args: {
        /** Tokens after `--`, which remain positional. */
        afterBreak: string[];
        /** Ordinary tokens belonging to the current dynamic command. */
        dynamic: string[];
    }
}