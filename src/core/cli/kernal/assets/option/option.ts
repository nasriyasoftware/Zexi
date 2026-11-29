import atomix from "@nasriya/atomix";
import { normalizeName } from "../../utils/utils";
import { ZexiOptionPreservedNamesOverrideSymbol } from "../keys";
import type { OptionAbbrev, OptionName } from "../../types/types";
import type { CLIOptionConfigType, CLIOptionParams, OptionDataType } from "./types";

const hasOwnProp = atomix.dataTypes.record.hasOwnProperty;

/**
 * Option names reserved for framework-provided functionality.
 *
 * These identifiers cannot be used by ordinary option definitions.
 * The preserved name `help` is reserved for the built-in help option.
 *
 * @internal
 */
const preservedKeys = ['help'];

/**
 * Option abbreviations reserved for framework-provided functionality.
 *
 * These identifiers cannot be used by ordinary option definitions.
 * The abbreviation `h` is reserved for the built-in help option.
 *
 * @internal
 */
const preservedAbbrevs = ['h'];

/**
 * Represents the definition and configuration of a command-line option.
 *
 * `CLIOption` describes an option that can be declared for a CLI command.
 * It defines the option's identifier, optional abbreviation, description,
 * expected data type, required state, and optional default value.
 *
 * An option definition describes how an option is recognized and interpreted
 * by the CLI system. It does not represent the runtime value supplied by a
 * user. Runtime option values are represented separately by {@link OptionData}.
 *
 * The class validates its configuration during construction and stores the
 * resulting configuration in a private object. Its properties are exposed
 * through read-only getters.
 *
 * ---------------------------------------------------------------------
 * 🔷 Option identifiers
 * ---------------------------------------------------------------------
 *
 * Every option must have a full name. An abbreviation may also be supplied
 * as an alternative identifier.
 *
 * Identifiers are stored without command-line prefixes:
 *
 * - `name: 'verbose'` represents `--verbose`.
 * - `abbrev: 'v'` represents `-v`.
 *
 * The CLI parsing and presentation layers are responsible for applying
 * the appropriate prefixes.
 *
 * ---------------------------------------------------------------------
 * 🔷 Configuration and validation
 * ---------------------------------------------------------------------
 *
 * The constructor validates the supplied configuration and normalizes
 * option identifiers using {@link normalizeName}.
 *
 * The following configuration properties are supported:
 *
 * - `name`: required full option name.
 * - `abbrev`: optional single-character abbreviation.
 * - `description`: optional non-empty description.
 * - `dataType`: expected value type; defaults to `string`.
 * - `required`: whether the option must be supplied; defaults to `false`.
 * - `defaultValue`: optional value matching the configured data type.
 *
 * Invalid configuration is rejected during construction.
 *
 * ---------------------------------------------------------------------
 * 🔷 Preserved identifiers
 * ---------------------------------------------------------------------
 *
 * The framework reserves the option name `help` and abbreviation `h`
 * for its built-in help functionality.
 *
 * Ordinary option definitions cannot claim these identifiers.
 * Framework-owned definitions can bypass this particular restriction by
 * supplying the internal {@link ZexiOptionPreservedNamesOverrideSymbol}
 * authorization token to the constructor.
 *
 * This override bypasses only the preserved-identifier checks. All other
 * configuration validation remains in effect.
 *
 * ---------------------------------------------------------------------
 * 🔷 Configuration immutability
 * ---------------------------------------------------------------------
 *
 * The internal configuration reference is private and its properties are
 * exposed through getters. Consumers cannot directly replace individual
 * configuration properties through the public API.
 *
 * @typeParam K - The data type expected by this option. Defaults to
 * `string`.
 *
 * @since 1.0.0
 */
export class CLIOption<K extends OptionDataType = 'string'> {
    /**
     * Stores the validated configuration of this option.
     *
     * The configuration is initialized with the default values used when
     * optional properties are omitted:
     *
     * - `name`: an initially empty branded string, replaced during
     *   construction after the required name is validated.
     * - `abbrev`: `undefined`.
     * - `description`: `undefined`.
     * - `required`: `false`.
     * - `defaultValue`: `undefined`.
     * - `dataType`: `string`.
     *
     * The constructor updates this object as it validates the supplied
     * configuration.
     *
     * The field is private, so the configuration cannot be accessed or
     * modified directly outside this class.
     *
     * @private
     */
    readonly #_configs: CLIOptionConfigType<K> = {
        name: '' as OptionName,
        abbrev: undefined,
        description: undefined,
        required: false,
        defaultValue: undefined,
        dataType: 'string' as K
    }

    /**
     * Creates and validates a command-line option definition.
     *
     * The constructor accepts a configuration object describing the
     * option and validates each provided property before storing it.
     *
     * Configuration properties are processed in the following order:
     *
     * 1. Validate that the configuration is a record object.
     * 2. Normalize and validate the required option name.
     * 3. Normalize and validate the optional abbreviation.
     * 4. Validate and trim the optional description.
     * 5. Validate the optional required flag.
     * 6. Validate the optional data type.
     * 7. Validate and store the optional default value against the
     *    resulting data type.
     *
     * ---------------------------------------------------------------------
     * 🔷 Configuration object
     * ---------------------------------------------------------------------
     *
     * The supplied configuration must be a record object according to
     * `atomix.valueIs.record`.
     *
     * The constructor uses an own-property check when determining whether
     * a configuration property was supplied. This means inherited
     * properties are not treated as explicitly provided configuration.
     *
     * ---------------------------------------------------------------------
     * 🔷 Option name
     * ---------------------------------------------------------------------
     *
     * The `name` property is required.
     *
     * Its value is normalized using {@link normalizeName} and stored as
     * an {@link OptionName}.
     *
     * Unless the preserved-name override token is supplied, the name
     * `help` is rejected because it is reserved for framework use.
     *
     * ---------------------------------------------------------------------
     * 🔷 Abbreviation
     * ---------------------------------------------------------------------
     *
     * The `abbrev` property is optional.
     *
     * When supplied, it is normalized using {@link normalizeName}.
     * The resulting abbreviation must contain exactly one character at
     * most. An abbreviation longer than one character is rejected.
     *
     * Unless the preserved-name override token is supplied, the
     * abbreviation `h` is rejected because it is reserved for the
     * built-in help option.
     *
     * ---------------------------------------------------------------------
     * 🔷 Description
     * ---------------------------------------------------------------------
     *
     * When provided, the description must be a string. It is trimmed
     * before storage, and an empty result is rejected.
     *
     * ---------------------------------------------------------------------
     * 🔷 Required state
     * ---------------------------------------------------------------------
     *
     * When provided, `required` must be a boolean. If omitted, it remains
     * `false`.
     *
     * ---------------------------------------------------------------------
     * 🔷 Data type
     * ---------------------------------------------------------------------
     *
     * When provided, `dataType` must be a string matching one of the
     * supported values:
     *
     * - `string`
     * - `boolean`
     * - `number`
     * - `date`
     *
     * If omitted, the option retains the default type `string`.
     *
     * ---------------------------------------------------------------------
     * 🔷 Default value
     * ---------------------------------------------------------------------
     *
     * When provided, `defaultValue` must match the configured data type:
     *
     * - `string` requires a string.
     * - `number` requires a number.
     * - `boolean` requires a boolean.
     * - `date` requires an instance of `Date`.
     *
     * The data type is resolved before the default value is validated.
     * Therefore, an explicitly supplied `dataType` determines the
     * expected type of `defaultValue`.
     *
     * ---------------------------------------------------------------------
     * 🔷 Preserved-name authorization
     * ---------------------------------------------------------------------
     *
     * The optional authorization token allows framework-owned option
     * definitions to use identifiers reserved for built-in functionality.
     *
     * Only an exact identity match with
     * {@link ZexiOptionPreservedNamesOverrideSymbol} bypasses the reserved
     * name and abbreviation checks. Supplying any other symbol does not
     * grant this authorization.
     *
     * The token does not bypass configuration validation or the
     * single-character abbreviation restriction.
     *
     * @param configs - The configuration describing the option.
     * @param bypassPreservedKeysAuth - Internal authorization token
     * allowing the use of reserved option identifiers.
     *
     * @throws {TypeError} If the configuration is not a record object.
     * @throws {TypeError} If the description, required flag, data type,
     * or default value has an invalid type.
     * @throws {Error} If the option name is missing, or if a reserved
     * identifier is used without authorization.
     * @throws {RangeError} If the description is empty after trimming,
     * the abbreviation exceeds one character, or the data type is
     * unsupported.
     *
     * @example
     * ```ts
     * const option = new CLIOption({
     *     name: 'verbose',
     *     abbrev: 'v',
     *     description: 'Enable verbose output.',
     *     dataType: 'boolean',
     *     required: false,
     *     defaultValue: false
     * });
     * ```
     *
     * @example
     * ```ts
     * const option = new CLIOption({
     *     name: 'count',
     *     dataType: 'number',
     *     defaultValue: 10
     * });
     * ```
     *
     * @example
     * ```ts
     * const option = new CLIOption({
     *     name: 'created-after',
     *     dataType: 'date',
     *     defaultValue: new Date()
     * });
     * ```
     *
     * @example
     * ```ts
     * // Framework-owned option definition.
     * const helpOption = new CLIOption({
     *     name: 'help',
     *     abbrev: 'h',
     *     dataType: 'boolean',
     *     defaultValue: false
     * }, ZexiOptionPreservedNamesOverrideSymbol);
     * ```
     *
     * @remarks
     * The constructor validates only the properties explicitly supplied
     * as own properties of the configuration object. Omitted properties
     * retain their initialized defaults.
     */
    constructor(configs: CLIOptionParams<K>, bypassPreservedKeysAuth?: symbol) {
        if (!atomix.valueIs.record(configs)) {
            throw new TypeError(`Expected configs to be a record object, but got ${typeof configs}`);
        }

        if (hasOwnProp(configs, 'name')) {
            const name = normalizeName(configs.name);
            if (bypassPreservedKeysAuth !== ZexiOptionPreservedNamesOverrideSymbol && preservedKeys.includes(name)) {
                throw new Error(`The option name "${name}" is reserved`);
            }

            this.#_configs.name = name as OptionName;
        } else {
            throw new Error('Option name is required');
        }

        if (hasOwnProp(configs, 'abbrev')) {
            const abbrev = normalizeName(configs.abbrev);
            if (abbrev.length > 1) {
                throw new Error('Abbreviation must be a single character');
            }

            if (bypassPreservedKeysAuth !== ZexiOptionPreservedNamesOverrideSymbol && preservedAbbrevs.includes(abbrev)) {
                throw new Error(`The option abbreviation "${abbrev}" is reserved`);
            }

            this.#_configs.abbrev = abbrev as OptionAbbrev;
        }

        if (hasOwnProp(configs, 'description')) {
            if (typeof configs.description !== 'string') {
                throw new TypeError(`The option description (when provided) must be a string, instead got ${typeof configs.description}`);
            }

            const desc = configs.description.trim();
            if (desc.length === 0) {
                throw new RangeError('Option description (when provided) cannot be empty');
            }

            this.#_configs.description = desc;
        }

        if (hasOwnProp(configs, 'required')) {
            if (typeof configs.required !== 'boolean') {
                throw new TypeError(`The option required (when provided) must be a boolean, instead got ${typeof configs.required}`);
            }

            this.#_configs.required = configs.required;
        }

        if (hasOwnProp(configs, 'dataType')) {
            if (typeof configs.dataType !== 'string') {
                throw new TypeError(`The option dataType (when provided) must be a string, instead got ${typeof configs.dataType}`);
            }

            const allowedDataTypes = ['string', 'boolean', 'number', 'date'];
            if (!allowedDataTypes.includes(configs.dataType)) {
                throw new RangeError(`The option dataType (when provided) must be one of ${allowedDataTypes.join(', ')}, instead got ${configs.dataType}`);
            }

            this.#_configs.dataType = configs.dataType;
        }

        if (hasOwnProp(configs, 'defaultValue')) {
            if (['string', 'number', 'boolean'].includes(this.#_configs.dataType)) {
                if (typeof configs.defaultValue !== this.#_configs.dataType) {
                    throw new TypeError(`The option defaultValue (when provided) must match the option dataType (${this.#_configs.dataType}), instead got ${typeof configs.defaultValue}`);
                }
            } else if (this.#_configs.dataType === 'date') {
                if (!(configs.defaultValue instanceof Date)) {
                    throw new TypeError(`The option defaultValue (when provided) must match the option dataType (${this.#_configs.dataType}), instead got ${typeof configs.defaultValue}`);
                }
            }

            this.#_configs.defaultValue = configs.defaultValue;
        }
    }

    /**
     * Gets the full name of the option.
     *
     * The name is the primary identifier used to refer to this option.
     * It is supplied without a command-line prefix; the CLI presentation
     * and parsing layers apply the appropriate prefix when displaying or
     * recognizing it.
     *
     * For example, an option with the name `verbose` is represented as
     * `--verbose` on the command line.
     *
     * ---------------------------------------------------------------------
     * 🔷 Identifier semantics
     * ---------------------------------------------------------------------
     *
     * The full name is required for every option and is the key used by
     * {@link CLIOptionManager} when storing the definition.
     *
     * If an abbreviation is configured, it provides an alternative
     * identifier for the same option. It does not replace the full name.
     *
     * @returns The normalized full option name.
     *
     * @example
     * ```ts
     * console.log(option.name); // "verbose"
     * ```
     */
    get name(): CLIOptionConfigType<K>["name"] {
        return this.#_configs.name;
    }

    /**
     * Gets the optional abbreviation of the option.
     *
     * The abbreviation is an alternative, shortened identifier for the
     * option. It is supplied and stored without the command-line prefix.
     *
     * For example, an abbreviation of `v` represents `-v`.
     *
     * ---------------------------------------------------------------------
     * 🔷 Abbreviation semantics
     * ---------------------------------------------------------------------
     *
     * An abbreviation is optional. If none was configured, this getter
     * returns `undefined`.
     *
     * When configured, the abbreviation is limited to a single character
     * by the constructor.
     *
     * @returns The option abbreviation, or `undefined` if none was
     * configured.
     *
     * @example
     * ```ts
     * console.log(option.abbrev); // "v"
     * ```
     */
    get abbrev(): CLIOptionConfigType<K>["abbrev"] {
        return this.#_configs.abbrev;
    }

    /**
     * Gets the description of the option.
     *
     * The description provides explanatory text about the option and is
     * intended for use in command help information.
     *
     * ---------------------------------------------------------------------
     * 🔷 Description semantics
     * ---------------------------------------------------------------------
     *
     * The description is optional. When supplied, it is validated as a
     * non-empty string and trimmed during construction.
     *
     * If no description was configured, this getter returns `undefined`.
     *
     * @returns The trimmed option description, or `undefined` if none
     * was configured.
     *
     * @example
     * ```ts
     * console.log(option.description);
     * // "Enable verbose output."
     * ```
     */
    get description(): CLIOptionConfigType<K>["description"] {
        return this.#_configs.description;
    }

    /**
     * Gets the expected data type of the option.
     *
     * The data type describes the kind of value expected for this option.
     * It is used by the CLI processing pipeline when interpreting and
     * validating supplied option values.
     *
     * ---------------------------------------------------------------------
     * 🔷 Supported data types
     * ---------------------------------------------------------------------
     *
     * The supported types are:
     *
     * - `string`: a string value.
     * - `number`: a numeric value.
     * - `boolean`: a boolean value.
     * - `date`: a JavaScript `Date` value.
     *
     * If no data type is configured, the option defaults to `string`.
     *
     * @returns The configured option data type.
     *
     * @example
     * ```ts
     * console.log(option.dataType); // "boolean"
     * ```
     */
    get dataType(): CLIOptionConfigType<K>["dataType"] {
        return this.#_configs.dataType;
    }

    /**
     * Gets whether the option is required.
     *
     * A required option is one that the CLI processing pipeline expects
     * the user to supply. The enforcement of this requirement occurs
     * during option processing, not in this getter.
     *
     * ---------------------------------------------------------------------
     * 🔷 Required-state semantics
     * ---------------------------------------------------------------------
     *
     * The property defaults to `false` when omitted from the configuration.
     *
     * @returns `true` if the option is required; otherwise, `false`.
     *
     * @example
     * ```ts
     * if (option.required) {
     *     console.log('This option must be supplied.');
     * }
     * ```
     */
    get required(): CLIOptionConfigType<K>["required"] {
        return this.#_configs.required;
    }

    /**
     * Gets the configured default value of the option.
     *
     * The default value is the value configured to be used when the option
     * is not explicitly supplied, subject to the behavior of the CLI
     * processing pipeline.
     *
     * This getter only exposes the configured value. It does not determine
     * whether the option was supplied or resolve the effective runtime
     * value.
     *
     * ---------------------------------------------------------------------
     * 🔷 Default-value typing
     * ---------------------------------------------------------------------
     *
     * The value's static type corresponds to the option's generic data
     * type:
     *
     * - `string` options use `string`.
     * - `number` options use `number`.
     * - `boolean` options use `boolean`.
     * - `date` options use `Date`.
     *
     * If no default value was configured, this getter returns `undefined`.
     *
     * @returns The configured default value, or `undefined` if none was
     * configured.
     *
     * @example
     * ```ts
     * const defaultValue = option.defaultValue;
     *
     * if (defaultValue !== undefined) {
     *     console.log(defaultValue);
     * }
     * ```
     */
    get defaultValue(): CLIOptionConfigType<K>["defaultValue"] {
        return this.#_configs.defaultValue;
    }
}

export default CLIOption;