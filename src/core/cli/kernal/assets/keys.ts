/**
 * Internal CLI Authorization and Override Keys
 * ---------------------------------------------
 *
 * Contains unique symbols used by the CLI infrastructure to authorize
 * internal operations and control access to reserved option identifiers.
 *
 * These symbols act as internal capabilities: possession of the exact
 * symbol grants access to a specific operation or bypass mechanism.
 *
 * They are not intended to be used by CLI consumers.
 *
 * ---------------------------------------------------------------------
 * 🔷 COMMAND AUTHORIZATION
 * ---------------------------------------------------------------------
 *
 * {@link ZexiCommandSymbol} is the authorization token for protected
 * command-management and execution operations.
 *
 * It allows trusted package infrastructure to perform operations that
 * must not be directly accessible through the consumer-facing command API.
 *
 * The symbol is used by the command controller and command implementation
 * to authorize operations such as:
 *
 * - Retrieving the underlying {@link CLICommand} wrapped by a
 *   {@link ZexiCLICommand}.
 * - Finalizing a command after its configuration and registration
 *   lifecycle has completed.
 * - Executing a resolved command through its middleware and action
 *   pipeline.
 *
 * Authorization is performed by comparing the supplied token against
 * the exact {@link ZexiCommandSymbol} instance.
 *
 * A missing or different symbol does not grant authorization.
 *
 * For example, command execution rejects direct calls that do not supply
 * the internal authorization token.
 *
 * ```ts
 * if (via !== ZexiCommandSymbol) {
 *     throw new Error(
 *         `Unable to execute command "${this.name}" directly`
 *     );
 * }
 * ```
 *
 * The symbol is shared by the relevant internal CLI components, allowing
 * them to coordinate protected operations without exposing those
 * operations as consumer-facing functionality.
 *
 * ---------------------------------------------------------------------
 * 🔷 PRESERVED OPTION NAMES OVERRIDE
 * ---------------------------------------------------------------------
 *
 * {@link ZexiOptionPreservedNamesOverrideSymbol} is the authorization
 * token used to bypass the reserved option-name and abbreviation checks
 * during {@link CLIOption} construction.
 *
 * The CLI framework reserves certain option identifiers for its own use.
 * These identifiers cannot normally be assigned to consumer-defined
 * options.
 *
 * The currently preserved identifiers are:
 *
 * - Option name: `help`
 * - Option abbreviation: `h`
 *
 * Supplying this symbol when constructing a {@link CLIOption} allows
 * framework-owned options to use these otherwise reserved identifiers.
 *
 * Without the exact authorization symbol, attempting to create an option
 * with a preserved name or abbreviation results in an error.
 *
 * This mechanism is used by the framework-owned help option:
 *
 * ```ts
 * const helpOption = new CLIOption({
 *     name: 'help',
 *     abbrev: 'h',
 *     dataType: 'boolean',
 *     defaultValue: false
 * }, ZexiOptionPreservedNamesOverrideSymbol);
 * ```
 *
 * This permits the CLI framework to provide its built-in `--help` and
 * `-h` functionality without allowing consumers to redefine those
 * reserved identifiers.
 *
 * The override only bypasses the preserved-name checks. It does not
 * disable the other validation performed by {@link CLIOption}.
 *
 * ---------------------------------------------------------------------
 * 🔷 IMPLEMENTATION NOTES
 * ---------------------------------------------------------------------
 *
 * - Both keys are unique symbol instances created by the JavaScript
 *   `Symbol()` function.
 * - Authorization relies on symbol identity, not the symbol description.
 * - A different symbol with the same description does not grant access.
 * - The command authorization key and preserved-option override key
 *   serve separate purposes and are not interchangeable.
 * - These symbols are internal implementation details and should not be
 *   exposed as part of the consumer-facing API.
 *
 * @since 1.0.0
 */

/**
 * Internal authorization token for protected CLI command operations.
 *
 * Used by trusted CLI infrastructure to authorize access to internal
 * command-management and execution functionality.
 *
 * @internal
 * @since 1.0.0
 */
export const ZexiCommandSymbol = Symbol('ZexiCommand');

/**
 * Internal authorization token for overriding preserved CLI option
 * identifiers.
 *
 * Allows framework-owned options to use reserved names and abbreviations
 * that are otherwise unavailable to consumer-defined options.
 *
 * @internal
 * @since 1.0.0
 */
export const ZexiOptionPreservedNamesOverrideSymbol = Symbol('ZexiOptionPreservedNamesOverride');
