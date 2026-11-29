import type { CLIOption } from "./option";
import type { OptionDataType } from "./types";

/**
 * Represents the runtime value associated with a CLI option definition.
 *
 * `OptionData` pairs a {@link CLIOption} definition with a value associated
 * with that option. It provides a common representation for carrying both
 * the option's metadata and its corresponding runtime value.
 *
 * The class keeps the option definition and value together rather than
 * requiring consumers of parsed option data to maintain a separate
 * association between an option and its value.
 *
 * Unlike {@link CLIOption}, which describes how an option is configured,
 * `OptionData` represents the data associated with an option after it has
 * been processed.
 *
 * ---------------------------------------------------------------------
 * 🔷 Responsibilities
 * ---------------------------------------------------------------------
 *
 * - Retain the option definition associated with a runtime value.
 * - Retain the value associated with that definition.
 * - Provide read-only access to both through dedicated getters.
 *
 * ---------------------------------------------------------------------
 * 🔷 Data ownership and immutability
 * ---------------------------------------------------------------------
 *
 * Both constructor arguments are retained as references or values in
 * private fields. The class does not clone, validate, transform, or
 * otherwise modify either argument.
 *
 * Its private fields are declared `readonly`, meaning their references
 * cannot be reassigned after construction. This does not make the
 * referenced objects deeply immutable.
 *
 * In particular, the option definition remains the original
 * {@link CLIOption} instance supplied to the constructor.
 *
 * ---------------------------------------------------------------------
 * 🔷 Value typing
 * ---------------------------------------------------------------------
 *
 * The value is stored as `unknown` because this class does not enforce
 * a relationship between the option's declared data type and the supplied
 * runtime value.
 *
 * Consumers must use the associated option definition's `dataType` when
 * determining how to interpret the value, and perform appropriate
 * narrowing or validation before using it as a specific type.
 *
 * @internal
 * @since 1.0.0
 */
export class OptionData {
    /**
     * The option definition associated with this runtime value.
     *
     * This field retains the exact {@link CLIOption} instance supplied to
     * the constructor. It provides access to the option's name,
     * abbreviation, description, required state, declared data type, and
     * default value.
     *
     * The reference cannot be reassigned after construction.
     *
     * @private
     */
    readonly #_option: CLIOption<OptionDataType>;

    /**
     * The runtime value associated with the option definition.
     *
     * The value is typed as `unknown` because this class does not perform
     * runtime validation or enforce the relationship between the value's
     * actual type and the option definition's declared `dataType`.
     *
     * The supplied value is retained as-is. No conversion, cloning, or
     * default-value resolution is performed by this class.
     *
     * The reference or primitive value cannot be reassigned after
     * construction.
     *
     * @private
     */
    readonly #_value: unknown;

    /**
     * Creates an `OptionData` instance associating an option definition
     * with a runtime value.
     *
     * Both arguments are stored as supplied. The constructor does not
     * validate the value against the option's declared data type, resolve
     * defaults, or perform any parsing or conversion.
     *
     * Those responsibilities belong to the components that construct
     * option data during command-line processing.
     *
     * ---------------------------------------------------------------------
     * 🔷 Definition association
     * ---------------------------------------------------------------------
     *
     * The supplied option definition identifies which CLI option the
     * value belongs to. The same definition can be retrieved later through
     * {@link definition}.
     *
     * ---------------------------------------------------------------------
     * 🔷 Value storage
     * ---------------------------------------------------------------------
     *
     * The supplied value is stored without modification and can be
     * retrieved through {@link value}.
     *
     * Since the value parameter is `unknown`, callers can supply values
     * of any type. This constructor does not guarantee that the supplied
     * value matches the option definition.
     *
     * @param option - The option definition associated with the value.
     * @param data - The runtime value associated with the option.
     *
     * @example
     * ```ts
     * const option = new CLIOption({
     *     name: 'verbose',
     *     abbrev: 'v',
     *     dataType: 'boolean'
     * });
     *
     * const data = new OptionData(option, true);
     *
     * console.log(data.definition.name); // "verbose"
     * console.log(data.value);           // true
     * ```
     *
     * @remarks
     * The constructor does not enforce the relationship between
     * `option.dataType` and `data`. For example, it is possible to
     * construct an instance with a boolean option and a string value.
     */
    constructor(option: CLIOption<OptionDataType>, data: unknown) {
        this.#_option = option;
        this.#_value = data;
    }

    /**
     * Gets the option definition associated with this runtime value.
     *
     * Returns the original {@link CLIOption} instance supplied to the
     * constructor. The definition provides the metadata needed to identify
     * and interpret the associated value.
     *
     * ---------------------------------------------------------------------
     * 🔷 Returned definition
     * ---------------------------------------------------------------------
     *
     * The returned object is not a clone. It is the same instance retained
     * internally by this `OptionData` object.
     *
     * The getter does not modify the definition or perform any additional
     * lookup.
     *
     * @returns The option definition associated with this value.
     *
     * @example
     * ```ts
     * const definition = data.definition;
     *
     * console.log(definition.name);
     * console.log(definition.dataType);
     * ```
     */
    get definition(): CLIOption<OptionDataType> {
        return this.#_option;
    }

    /**
     * Gets the runtime value associated with the option definition.
     *
     * Returns the exact value supplied to the constructor, without
     * conversion, validation, or default-value resolution.
     *
     * ---------------------------------------------------------------------
     * 🔷 Value interpretation
     * ---------------------------------------------------------------------
     *
     * The return type is `unknown`, so consumers must establish the
     * value's type before performing type-specific operations.
     *
     * The associated option definition can be accessed through
     * {@link definition}. Its `dataType` describes the type expected for
     * the option, but does not by itself narrow the returned value at
     * compile time.
     *
     * @returns The runtime value associated with the option, typed as
     * `unknown`.
     *
     * @example
     * ```ts
     * const value = data.value;
     *
     * if (typeof value === 'boolean') {
     *     console.log(value);
     * }
     * ```
     *
     * @example
     * ```ts
     * const { definition, value } = data;
     *
     * console.log(definition.name, value);
     * ```
     */
    get value(): unknown {
        return this.#_value;
    }
}

export default OptionData;