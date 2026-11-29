
import type { Brand } from "@nasriya/atomix";

/**
 * Command Name
 * ------------
 *
 * A branded string representing a CLI command name.
 *
 * `CommandName` distinguishes command identifiers from ordinary strings
 * and other CLI identifier types at compile time.
 *
 * The brand provides type-level distinction only; the underlying runtime
 * value remains a regular JavaScript string.
 *
 * @example
 * ```ts
 * const commandName = 'build' as CommandName;
 * ```
 *
 * @since 1.0.0
 */
export type CommandName = Brand<string, "CommandName">;

/**
 * Option Name
 * -----------
 *
 * A branded string representing the full name of a CLI option, excluding
 * its leading dashes.
 *
 * For example, the identifier for `--verbose` is `verbose`.
 *
 * The CLI formatting layer is responsible for applying the appropriate
 * prefix when displaying or constructing the option's command-line form.
 *
 * `OptionName` distinguishes full option names from command names,
 * abbreviations, and ordinary strings at compile time.
 *
 * @example
 * ```ts
 * const optionName = 'verbose' as OptionName;
 * ```
 *
 * @since 1.0.0
 */
export type OptionName = Brand<string, "OptionName">;

/**
 * Option Abbreviation
 * -------------------
 *
 * A branded string representing an abbreviated CLI option identifier,
 * excluding its leading dash.
 *
 * For example, the abbreviation for `-v` is `v`.
 *
 * The CLI formatting layer is responsible for applying the appropriate
 * prefix when displaying or constructing the option's command-line form.
 *
 * `OptionAbbrev` distinguishes abbreviated option identifiers from full
 * option names, command names, and ordinary strings at compile time.
 *
 * @example
 * ```ts
 * const abbreviation = 'v' as OptionAbbrev;
 * ```
 *
 * @since 1.0.0
 */
export type OptionAbbrev = Brand<string, "OptionAbbrev">;

/**
 * Option Identifier
 * -----------------
 *
 * Represents either a full option name or an option abbreviation.
 *
 * Both forms exclude their leading dashes:
 *
 * - `OptionName`: `verbose` (displayed as `--verbose`).
 * - `OptionAbbrev`: `v` (displayed as `-v`).
 *
 * `OptionID` is useful for APIs that accept either form when identifying,
 * resolving, or looking up a CLI option.
 *
 * @example
 * ```ts
 * function findOption(id: OptionID) {
 *     // Resolve an option by its full name or abbreviation.
 * }
 *
 * const fullName = 'verbose' as OptionName;
 * const shortName = 'v' as OptionAbbrev;
 *
 * findOption(fullName);
 * findOption(shortName);
 * ```
 *
 * @since 1.0.0
 */
export type OptionID = OptionName | OptionAbbrev;