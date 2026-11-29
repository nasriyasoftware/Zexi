import type { OptionAbbrev, OptionName } from "../../types/types";

/**
 * Maps each supported CLI option data type to its corresponding
 * JavaScript value type.
 *
 * `DataTypeMap` defines the relationship between the data type declared
 * by a CLI option and the JavaScript type expected for its value.
 *
 * It serves as the central type mapping used by the option configuration
 * types to ensure that default values correspond to their declared data
 * types.
 *
 * ---------------------------------------------------------------------
 * 🔷 Supported data types
 * ---------------------------------------------------------------------
 *
 * | Data type | JavaScript value type |
 * |-----------|-----------------------|
 * | `string`  | `string`              |
 * | `number`  | `number`              |
 * | `boolean` | `boolean`             |
 * | `date`    | `Date`                |
 *
 * ---------------------------------------------------------------------
 * 🔷 Type relationship
 * ---------------------------------------------------------------------
 *
 * The keys of this type represent the supported option data types, while
 * their associated values represent the corresponding JavaScript types.
 *
 * This mapping is used by {@link OptionDataType} to derive the supported
 * data type identifiers and by {@link CLIOptionParams} and
 * {@link CLIOptionConfigType} to type their default values.
 *
 * @example
 * ```ts
 * type StringValue = DataTypeMap['string'];
 * // string
 *
 * type DateValue = DataTypeMap['date'];
 * // Date
 * ```
 *
 * @since 1.0.0
 */
export type DataTypeMap = {
    string: string;
    number: number;
    boolean: boolean;
    date: Date;
};

/**
 * Represents the set of data types supported by CLI options.
 *
 * This type is derived from the keys of {@link DataTypeMap}, ensuring
 * that the supported option data types remain synchronized with the
 * corresponding JavaScript value-type mapping.
 *
 * ---------------------------------------------------------------------
 * 🔷 Supported values
 * ---------------------------------------------------------------------
 *
 * - `string`
 * - `number`
 * - `boolean`
 * - `date`
 *
 * ---------------------------------------------------------------------
 * 🔷 Usage
 * ---------------------------------------------------------------------
 *
 * `OptionDataType` is used as the generic constraint for option
 * definitions and their configuration types. It determines which
 * JavaScript value type is associated with a particular option.
 *
 * @example
 * ```ts
 * const dataType: OptionDataType = 'boolean';
 * ```
 *
 * @example
 * ```ts
 * type OptionValue<K extends OptionDataType> = DataTypeMap[K];
 *
 * type StringOptionValue = OptionValue<'string'>;
 * // string
 *
 * type NumberOptionValue = OptionValue<'number'>;
 * // number
 * ```
 *
 * @since 1.0.0
 */
export type OptionDataType = keyof DataTypeMap;

/**
 * Describes the configuration accepted when defining a CLI option.
 *
 * `CLIOptionParams` represents the input configuration supplied when
 * constructing a {@link CLIOption}. It defines the option's identifier,
 * optional abbreviation, description, expected value type, required state,
 * and optional default value.
 *
 * The generic parameter `K` determines the option's declared data type
 * and consequently the expected type of its default value.
 *
 * ---------------------------------------------------------------------
 * 🔷 Generic parameter
 * ---------------------------------------------------------------------
 *
 * @typeParam K - The data type of the option, constrained to
 * {@link OptionDataType}.
 *
 * ---------------------------------------------------------------------
 * 🔷 Configuration properties
 * ---------------------------------------------------------------------
 *
 * - `name`: Required full option name, without the `--` prefix.
 * - `abbrev`: Optional single-character abbreviation, without the `-` prefix.
 * - `description`: Optional explanatory text displayed by the CLI's
 *   help or documentation facilities.
 * - `dataType`: Optional expected value type. Defaults to `string`.
 * - `required`: Optional flag indicating whether the option must be
 *   supplied. Defaults to `false`.
 * - `defaultValue`: Optional default value whose type corresponds to `K`.
 *
 * ---------------------------------------------------------------------
 * 🔷 Default-value typing
 * ---------------------------------------------------------------------
 *
 * The `defaultValue` property uses `DataTypeMap[K]` to associate its
 * type with the selected option data type.
 *
 * For example:
 *
 * - `CLIOptionParams<'string'>` accepts a string default value.
 * - `CLIOptionParams<'number'>` accepts a number default value.
 * - `CLIOptionParams<'boolean'>` accepts a boolean default value.
 * - `CLIOptionParams<'date'>` accepts a `Date` default value.
 *
 * ---------------------------------------------------------------------
 * 🔷 Runtime validation
 * ---------------------------------------------------------------------
 *
 * This type provides compile-time constraints. The {@link CLIOption}
 * constructor independently validates configuration values at runtime.
 *
 * In particular, it validates the option name, abbreviation,
 * description, required flag, data type, and default value.
 *
 * @example
 * ```ts
 * const stringOption: CLIOptionParams<'string'> = {
 *     name: 'output',
 *     description: 'Output file path.',
 *     dataType: 'string',
 *     defaultValue: './output.txt'
 * };
 * ```
 *
 * @example
 * ```ts
 * const booleanOption: CLIOptionParams<'boolean'> = {
 *     name: 'verbose',
 *     abbrev: 'v',
 *     dataType: 'boolean',
 *     defaultValue: false
 * };
 * ```
 *
 * @example
 * ```ts
 * const dateOption: CLIOptionParams<'date'> = {
 *     name: 'start-date',
 *     dataType: 'date',
 *     defaultValue: new Date()
 * };
 * ```
 *
 * @since 1.0.0
 */
export type CLIOptionParams<K extends OptionDataType> = {
    /**
     * The full name used to identify the option.
     *
     * The name is provided without command-line prefixes. For example,
     * `name: 'verbose'` represents the command-line option `--verbose`.
     *
     * The name is required and must be a string.
     *
     * The {@link CLIOption} constructor normalizes the supplied name and
     * rejects reserved identifiers unless the internal authorization
     * mechanism is used.
     *
     * @example
     * ```ts
     * name: 'verbose'
     * // --verbose
     * ```
     */
    name: string;

    /**
     * An optional abbreviated identifier for the option.
     *
     * The abbreviation is provided without the command-line prefix.
     * For example, `abbrev: 'v'` represents `-v`.
     *
     * When provided, the abbreviation must contain no more than one
     * character after normalization by the {@link CLIOption} constructor.
     *
     * @example
     * ```ts
     * abbrev: 'v'
     * // -v
     * ```
     */
    abbrev?: string;

    /**
     * An optional human-readable description of the option.
     *
     * The description explains the purpose or behavior of the option
     * and can be used by CLI help and documentation facilities.
     *
     * When provided, it must be a non-empty string. The
     * {@link CLIOption} constructor trims leading and trailing
     * whitespace before storing it.
     *
     * @example
     * ```ts
     * description: 'Enable verbose output.'
     * ```
     */
    description?: string;

    /**
     * The expected data type of the option's value.
     *
     * This property determines the JavaScript value type associated
     * with the option and is constrained by the generic parameter `K`.
     *
     * Supported values are:
     *
     * - `string`
     * - `number`
     * - `boolean`
     * - `date`
     *
     * When omitted, the option defaults to the `string` data type.
     *
     * The CLI processing pipeline uses the declared type when
     * interpreting and validating supplied option values. For example,
     * date values may be converted into JavaScript `Date` instances.
     *
     * @default 'string'
     *
     * @example
     * ```ts
     * dataType: 'number'
     * ```
     */
    dataType?: K;

    /**
     * Indicates whether the option must be supplied.
     *
     * When `true`, the option is considered required by the CLI
     * processing pipeline. When `false`, the option may be omitted,
     * subject to any applicable default-value behavior.
     *
     * The property defaults to `false` when omitted.
     *
     * @default false
     *
     * @example
     * ```ts
     * required: true
     * ```
     */
    required?: boolean;

    /**
     * The default value associated with the option.
     *
     * The value's type is determined by the generic parameter `K`
     * through {@link DataTypeMap}.
     *
     * For example:
     *
     * - A `string` option accepts a string default value.
     * - A `number` option accepts a number default value.
     * - A `boolean` option accepts a boolean default value.
     * - A `date` option accepts a `Date` instance.
     *
     * When omitted, no default value is configured.
     *
     * The {@link CLIOption} constructor performs runtime validation
     * to ensure that the supplied value matches the configured data type.
     *
     * @default undefined
     *
     * @example
     * ```ts
     * defaultValue: 'production'
     * ```
     */
    defaultValue?: DataTypeMap[K];
};

/**
 * Describes the complete, normalized configuration stored by a CLI option.
 *
 * `CLIOptionConfigType` represents the internal configuration structure
 * maintained by {@link CLIOption} after its constructor has processed
 * and validated the supplied {@link CLIOptionParams}.
 *
 * Unlike {@link CLIOptionParams}, which describes the input accepted
 * during construction, this type describes the resulting configuration.
 * It therefore uses normalized and branded identifiers, explicitly
 * represents optional properties as potentially `undefined`, and
 * contains resolved defaults for properties that were omitted.
 *
 * ---------------------------------------------------------------------
 * 🔷 Generic parameter
 * ---------------------------------------------------------------------
 *
 * @typeParam K - The declared data type of the option, constrained to
 * {@link OptionDataType}.
 *
 * ---------------------------------------------------------------------
 * 🔷 Configuration properties
 * ---------------------------------------------------------------------
 *
 * - `name`: Normalized and branded full option name.
 * - `abbrev`: Normalized and branded abbreviation, or `undefined`.
 * - `description`: Trimmed description, or `undefined`.
 * - `dataType`: Resolved option data type.
 * - `required`: Resolved required state.
 * - `defaultValue`: Default value matching the declared data type,
 *   or `undefined`.
 *
 * ---------------------------------------------------------------------
 * 🔷 Difference from CLIOptionParams
 * ---------------------------------------------------------------------
 *
 * `CLIOptionParams` describes what can be supplied by the caller.
 * `CLIOptionConfigType` describes the configuration after construction.
 *
 * Consequently:
 *
 * - `name` is represented by {@link OptionName} rather than `string`.
 * - `abbrev` is always present as a property, but may contain `undefined`.
 * - `description` is always present as a property, but may contain
 *   `undefined`.
 * - `dataType` is required because a default type is resolved.
 * - `required` is required because its default is resolved to `false`.
 * - `defaultValue` is always present as a property, but may contain
 *   `undefined`.
 *
 * ---------------------------------------------------------------------
 * 🔷 Internal usage
 * ---------------------------------------------------------------------
 *
 * This type describes the private configuration object maintained by
 * {@link CLIOption}. It is not the input configuration type and should
 * not be confused with the runtime value representation provided by
 * {@link OptionData}.
 *
 * @example
 * ```ts
 * const config: CLIOptionConfigType<'boolean'> = {
 *     name: 'verbose' as OptionName,
 *     abbrev: 'v' as OptionAbbrev,
 *     description: 'Enable verbose output.',
 *     dataType: 'boolean',
 *     required: false,
 *     defaultValue: false
 * };
 * ```
 *
 * @since 1.0.0
 */
export type CLIOptionConfigType<K extends OptionDataType> = {
    /**
     * The normalized full name of the option.
     *
     * Unlike the input `name` property in {@link CLIOptionParams},
     * this property uses the branded {@link OptionName} type.
     *
     * The name is stored without the `--` command-line prefix.
     */
    name: OptionName;

    /**
     * The normalized abbreviation of the option.
     *
     * This property is always present in the configuration object.
     * Its value is `undefined` when no abbreviation was configured.
     *
     * When defined, it uses the branded {@link OptionAbbrev} type and
     * is stored without the `-` command-line prefix.
     */
    abbrev: OptionAbbrev | undefined;

    /**
     * The normalized description of the option.
     *
     * This property is always present in the configuration object.
     * Its value is `undefined` when no description was configured.
     *
     * When defined, the description has already been validated and
     * trimmed by the {@link CLIOption} constructor.
     */
    description: string | undefined;

    /**
     * The resolved data type of the option.
     *
     * Unlike the optional `dataType` property in
     * {@link CLIOptionParams}, this property is always defined.
     * When the caller omits the data type, it resolves to `string`.
     *
     * The generic parameter `K` determines the expected JavaScript
     * value type associated with this configuration.
     */
    dataType: K;

    /**
     * The resolved required state of the option.
     *
     * Unlike the optional `required` property in
     * {@link CLIOptionParams}, this property is always defined.
     * When the caller omits the property, it resolves to `false`.
     */
    required: boolean;

    /**
     * The validated default value of the option.
     *
     * The value corresponds to the declared data type through
     * {@link DataTypeMap}. It is `undefined` when no default value
     * was configured.
     *
     * Unlike the optional `defaultValue` input property, this
     * configuration property is always present.
     */
    defaultValue: DataTypeMap[K] | undefined;
};