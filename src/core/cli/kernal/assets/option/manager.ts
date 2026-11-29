import type { CLIOption } from "./option";
import type { OptionDataType } from "./types";
import type { OptionAbbrev, OptionName } from "../../types/types";

/**
 * Manages the option definitions registered for a CLI command.
 *
 * `CLIOptionManager` provides the collection-management functionality used
 * internally by the CLI command system. It maintains the option definitions
 * associated with a command and provides operations for looking up existing
 * options, registering new ones, and retrieving the registered collection.
 *
 * Each option is stored using its full name as its map key. Its abbreviation,
 * when configured, is used as an alternative lookup identifier rather than
 * as a separate storage key.
 *
 * The manager enforces identifier uniqueness across the options it manages.
 * An option cannot be registered if either its full name or abbreviation
 * conflicts with an identifier belonging to an existing option.
 *
 * This class manages option definitions only. It does not store parsed
 * command-line values or maintain the runtime state of an option. Parsed
 * values are represented separately by {@link OptionData}.
 *
 * ---------------------------------------------------------------------
 * 🔷 Responsibilities
 * ---------------------------------------------------------------------
 *
 * - Maintain the collection of option definitions belonging to a command.
 * - Resolve an option using either its full name or abbreviation.
 * - Prevent conflicting option identifiers from being registered.
 * - Provide a snapshot of the currently registered option definitions.
 *
 * ---------------------------------------------------------------------
 * 🔷 Storage and organization
 * ---------------------------------------------------------------------
 *
 * Internally, the manager uses a private `Map` whose keys are option names
 * and whose values are the corresponding {@link CLIOption} instances.
 *
 * The map provides the following characteristics:
 *
 * - Each option is stored under its full name.
 * - Abbreviations are not stored as independent entries.
 * - Entries retain their insertion order.
 * - The underlying collection cannot be accessed directly from outside
 *   this class.
 *
 * ---------------------------------------------------------------------
 * 🔷 Identifier matching and uniqueness
 * ---------------------------------------------------------------------
 *
 * Option names and abbreviations are represented without their command-line
 * prefixes. For example, `verbose` identifies `--verbose`, while `v`
 * identifies `-v`.
 *
 * The manager compares these identifiers directly. It does not normalize
 * them or add command-line prefixes during lookup.
 *
 * When registering an option, both its name and abbreviation are checked
 * against the names and abbreviations of existing options. This prevents
 * two different options from claiming the same identifier.
 *
 * @internal
 * @since 1.0.0
 */
export class CLIOptionManager {
    /**
     * Stores the option definitions managed by this instance.
     *
     * The map is keyed by each option's full name. An option's abbreviation
     * is not registered as a separate key; abbreviation-based lookup is
     * performed by {@link find}.
     *
     * The field is private to this class, preventing other components from
     * directly modifying the collection or bypassing the manager's
     * registration checks.
     *
     * The map's insertion order also determines the order in which options
     * are returned by {@link list}.
     *
     * @private
     */
    readonly #_data = new Map<string, CLIOption<OptionDataType>>();

    /**
     * Finds an option using one or more option names or abbreviations.
     *
     * Each supplied identifier is compared against the full name and
     * configured abbreviation of the options currently registered in the
     * manager.
     *
     * The identifiers are treated as alternative lookup keys. An option is
     * returned as soon as any supplied identifier matches either its name
     * or abbreviation.
     *
     * If no registered option matches any of the supplied identifiers,
     * `null` is returned.
     *
     * ---------------------------------------------------------------------
     * 🔷 Lookup behavior
     * ---------------------------------------------------------------------
     *
     * The method iterates over the options in their map insertion order.
     * For each option, it checks every distinct identifier supplied by the
     * caller against:
     *
     * - The option's full name.
     * - The option's abbreviation, if one is configured.
     *
     * The first matching option is returned immediately. Consequently, if
     * different supplied identifiers match different registered options,
     * the result is determined by the order in which those options were
     * inserted into the manager, not by the order of the supplied
     * identifiers.
     *
     * The input identifiers are converted into a `Set` before comparison.
     * This eliminates repeated identifiers without changing their
     * first-occurrence order.
     *
     * ---------------------------------------------------------------------
     * 🔷 Matching rules
     * ---------------------------------------------------------------------
     *
     * - Matching is exact and case-sensitive.
     * - Names are compared only against names and abbreviations.
     * - Abbreviations are compared only when they are defined.
     * - No normalization or command-line prefix handling is performed.
     * - An empty identifier array produces no match.
     *
     * @param names - The option names or abbreviations to search for.
     *
     * @returns The first registered option matching any supplied identifier,
     * or `null` if no match is found.
     *
     * @example
     * ```ts
     * const option = manager.find(['verbose']);
     * // Finds the option whose full name is "verbose".
     * ```
     *
     * @example
     * ```ts
     * const option = manager.find(['v']);
     * // Finds an option whose abbreviation is "v".
     * ```
     *
     * @example
     * ```ts
     * const option = manager.find(['verbose', 'v']);
     * // Either identifier can resolve the option.
     * ```
     */
    find(names: (OptionName | OptionAbbrev)[]): CLIOption<OptionDataType> | null {
        const aliases = new Set(names);

        for (const option of this.#_data.values()) {
            for (const name of aliases) {
                if (
                    option.name === name ||
                    (
                        option.abbrev !== undefined &&
                        option.abbrev === name
                    )
                ) {
                    return option;
                }
            }
        }

        return null;
    }

    /**
     * Registers an option definition with the manager.
     *
     * Before inserting the supplied option, the manager checks whether any
     * of its identifiers are already assigned to an existing option.
     * Registration is rejected if a conflict is found.
     *
     * If no conflict exists, the option is stored using its full name as
     * the map key.
     *
     * ---------------------------------------------------------------------
     * 🔷 Duplicate detection
     * ---------------------------------------------------------------------
     *
     * The method delegates identifier matching to {@link find}, supplying
     * the incoming option's name and abbreviation as lookup identifiers.
     *
     * This detects conflicts between any combination of existing and
     * incoming identifiers:
     *
     * - Incoming name and existing name.
     * - Incoming name and existing abbreviation.
     * - Incoming abbreviation and existing name.
     * - Incoming abbreviation and existing abbreviation.
     *
     * A conflict prevents the incoming option from being inserted.
     *
     * ---------------------------------------------------------------------
     * 🔷 Storage behavior
     * ---------------------------------------------------------------------
     *
     * When no conflict is found, the option is inserted into the internal
     * map using `option.name` as its key.
     *
     * The manager stores the original option instance rather than creating
     * a copy. The registered definition is therefore the same object
     * supplied by the caller.
     *
     * @typeParam K - The data type of the option being registered.
     *
     * @param option - The option definition to register.
     *
     * @throws {Error} If an existing option matches the incoming option's
     * name or abbreviation.
     *
     * @example
     * ```ts
     * const option = new CLIOption({
     *     name: 'verbose',
     *     abbrev: 'v',
     *     dataType: 'boolean'
     * });
     *
     * manager.add(option);
     * ```
     *
     * @remarks
     * The duplicate check is performed against options already stored in
     * the manager. This method does not independently validate the
     * configuration of the supplied option; that responsibility belongs
     * to {@link CLIOption}.
     *
     * @note
     * The current implementation uses `option.abbrev!` when constructing
     * the lookup array. The non-null assertion only affects TypeScript's
     * static checking; it does not remove `undefined` at runtime.
     */
    add<K extends OptionDataType>(option: CLIOption<K>) {
        const opt = this.find([option.name, option.abbrev!]);

        if (opt) {
            const errMsg = [
                `Option with name "${option.name}" `,
                opt.abbrev ? `or abbreviation "${option.abbrev}" ` : '',
                'already exists'
            ].join('');

            throw new Error(errMsg);
        }

        this.#_data.set(option.name, option);
    }

    /**
     * Returns the option definitions currently registered with the manager.
     *
     * The returned array contains the managed option instances in their
     * insertion order.
     *
     * ---------------------------------------------------------------------
     * 🔷 Returned collection
     * ---------------------------------------------------------------------
     *
     * A new array is created from the values of the internal map each time
     * this method is called. Modifying the returned array does not modify
     * the manager's collection.
     *
     * For example, removing an element from the returned array does not
     * unregister the corresponding option from the manager.
     *
     * ---------------------------------------------------------------------
     * 🔷 Object references
     * ---------------------------------------------------------------------
     *
     * Although the array itself is a copy, its elements are the original
     * `CLIOption` instances stored by the manager. This is a shallow copy,
     * not a deep copy of the option definitions.
     *
     * @returns A new array containing all registered option definitions.
     *
     * @example
     * ```ts
     * const options = manager.list();
     *
     * for (const option of options) {
     *     console.log(option.name);
     * }
     * ```
     *
     * @example
     * ```ts
     * const options = manager.list();
     *
     * options.length = 0;
     *
     * // The manager's registered options remain unchanged.
     * console.log(manager.list());
     * ```
     *
     * @remarks
     * If no options have been registered, an empty array is returned.
     */
    list(): CLIOption<OptionDataType>[] {
        return Array.from(this.#_data.values());
    }
}

export default CLIOptionManager;