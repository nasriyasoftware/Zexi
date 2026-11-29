import { normalizeName } from "../../../utils/utils";
import type { OptionName } from "../../../types/types";
import type { CommandContextData, CommandContextOptions, AppCMDArgs } from "../../commands/core/types";

/**
 * Command Execution Context
 * -------------------------
 *
 * A frozen snapshot of one command's execution state, delivered to that
 * command's `onSeen` and `action` handlers (and to middleware) during the
 * runner's execution pipeline.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * The runner builds a fresh {@link CommandContext} for each command on the
 * resolved path, capturing the option set as it existed at that command's
 * depth (not after full traversal). Handlers receive this snapshot and read
 * options, arguments, and the resolved path through its accessors.
 *
 * The context is immutable: every field is frozen at construction. Handlers
 * cannot mutate the snapshot to affect other handlers or later invocations.
 *
 * ---------------------------------------------------------------------
 * 🔷 FIELD MODEL
 * ---------------------------------------------------------------------
 *
 * - `raw` — the original `process.argv.slice(2)` token stream, frozen.
 * - `path` — the command words resolved so far (e.g. `['imgs', 'resize']`),
 *   frozen.
 * - `cmd` — `path` joined by spaces, for convenient logging.
 * - `args` — the positional, loose, and combined argument collections, frozen.
 * - `options` — the typed option data accumulated at this depth, frozen.
 *
 * ---------------------------------------------------------------------
 * 🔷 ARGUMENT SHAPE
 * ---------------------------------------------------------------------
 *
 * `args` follows {@link AppCMDArgs}:
 *
 * - `positional` — tokens after `--`, never interpreted as options.
 * - `loose` — ordinary tokens collected by a dynamic command (empty for
 *   static commands).
 * - `all` — `loose` followed by `positional`, in that order.
 *
 * ---------------------------------------------------------------------
 * 🔷 OPTION ACCESS
 * ---------------------------------------------------------------------
 *
 * The {@link options} property exposes a small API for reading the frozen
 * option map: `get(name)` to retrieve a value, `has(name)` to check presence,
 * and `list()` to enumerate all options with their canonical names.
 *
 * @since 1.0.0
 */
export class CommandContext {
    /**
     * Frozen raw CLI tokens as captured by the runner.
     *
     * `process.argv.slice(2)` frozen at construction. Exposed read-only via
     * {@link CommandContext.raw}.
     *
     * @since 1.0.0
     */
    readonly #_rawCMD: readonly string[];

    /**
     * Frozen command-word path resolved during traversal.
     *
     * Each entry is a command word matched by the runner's walker. Together
     * they form the resolved path from the root to the command this context
     * belongs to. Exposed read-only via {@link CommandContext.path}.
     *
     * @since 1.0.0
     */
    readonly #_path: readonly string[];

    /**
     * The resolved path joined by spaces, for convenient logging.
     *
     * Computed once at construction from {@link #_path}. Exposed via
     * {@link CommandContext.cmd}.
     *
     * @since 1.0.0
     */
    readonly #_cmdTxt: string;

    /**
     * Frozen argument collections for this command.
     *
     * Carries `positional`, `loose`, and `all` per {@link AppCMDArgs}. The
     * object is frozen at construction. Exposed read-only via
     * {@link CommandContext.args}.
     *
     * @since 1.0.0
     */
    readonly #_arguments: AppCMDArgs;

    /**
     * Frozen typed-option map accumulated at this command's depth.
     *
     * Keyed by the option's canonical name. Each value is typed option data
     * carrying the declared definition and the coerced value. Exposed via
     * {@link CommandContext.options}.
     *
     * @since 1.0.0
     */
    readonly #_options: CommandContextOptions;

    /**
     * Creates a frozen command context snapshot.
     *
     * ---------------------------------------------------------------------
     * 🔷 IMMUTABILITY
     * ---------------------------------------------------------------------
     *
     * Every field is frozen in place: `raw`, `path`, `options`, and `args`
     * all become `Object.freeze`-d. Handlers receive a snapshot that cannot
     * be mutated to affect other handlers or later invocations.
     *
     * ---------------------------------------------------------------------
     * 🔷 PATH DERIVATION
     * ---------------------------------------------------------------------
     *
     * `cmdTxt` is computed once from the supplied `path` array joined by
     * spaces, so handlers can log the resolved command text without
     * re-deriving it.
     *
     * @param rawCTX The context data assembled by the runner for this command.
     * @since 1.0.0
     */
    constructor(rawCTX: CommandContextData) {
        this.#_rawCMD = Object.freeze(rawCTX.raw);
        this.#_path = Object.freeze(rawCTX.path);
        this.#_cmdTxt = rawCTX.path.join(' ');
        this.#_options = Object.freeze(rawCTX.options);
        this.#_arguments = Object.freeze(rawCTX.args);
    }

    /**
     * Gets the resolved command-word path.
     *
     * Each entry is a command word matched by the runner's walker during
     * descent. Together they form the path from the root to the command this
     * context belongs to.
     *
     * @returns A readonly array of command words.
     * @since 1.0.0
     */
    get path(): readonly string[] {
        return this.#_path;
    }

    /**
     * Gets the resolved path joined by spaces.
     *
     * Convenience for logging and diagnostic output. Computed once at
     * construction from {@link path}.
     *
     * @returns A string like `'imgs resize'`.
     * @since 1.0.0
     */
    get cmd(): string {
        return this.#_cmdTxt;
    }

    /**
     * Gets the raw CLI tokens as a readonly array.
     *
     * The original `process.argv.slice(2)` token stream, frozen at
     * construction. Includes every token the runner saw, not just the
     * resolved command words.
     *
     * @returns The frozen raw argument tokens.
     * @since 1.0.0
     */
    get raw(): readonly string[] {
        return this.#_rawCMD;
    }

    /**
     * Gets the argument collections for this command.
     *
     * Returns the frozen {@link AppCMDArgs} object containing `positional`,
     * `loose`, and `all` arrays. For static commands `loose` is empty; for
     * dynamic commands `loose` holds the ordinary tokens collected by the
     * parser.
     *
     * @returns A readonly {@link AppCMDArgs} snapshot.
     * @since 1.0.0
     */
    get args(): Readonly<AppCMDArgs> {
        return this.#_arguments;
    }

    /**
     * Option Access API
     * -----------------
     *
     * A small API for reading the frozen typed-option map accumulated at this
     * command's depth. Methods normalize the supplied name before lookup so
     * callers can use either the canonical name or any case variant.
     *
     * ---------------------------------------------------------------------
     * 🔷 LOOKUP MODEL
     * ---------------------------------------------------------------------
     *
     * The underlying map is keyed by the option's canonical name (as stored
     * by the runner's option-construction phase). Lookups normalize the
     * supplied name via {@link normalizeName} before consulting the map.
     *
     * ---------------------------------------------------------------------
     * 🔷 IMMUTABILITY
     * ---------------------------------------------------------------------
     *
     * The option map itself is frozen at construction. The methods here are
     * read-only and do not allow mutation of the underlying data.
     *
     * @since 1.0.0
     */
    readonly options = {
        /**
         * Retrieves the value of an option by its name.
         *
         * The supplied name is normalized via {@link normalizeName} before
         * lookup. Throws if no option is stored under the normalized key.
         *
         * @param name - The name of the option to retrieve.
         * @returns The value of the option.
         * @throws {Error} If the option is not found in this context.
         * @since 1.0.0
         */
        get: (name: string): unknown => {
            const normalizedKey = normalizeName<OptionName>(name);

            const option = this.#_options.get(normalizedKey);
            if (!option) {
                throw new Error(`Option "${name}" not found`);
            }

            return option.value;
        },

        /**
         * Checks whether an option is present in this context.
         *
         * The supplied name is normalized via {@link normalizeName} before
         * lookup. Returns `false` if no option is stored under the normalized
         * key, `true` otherwise.
         *
         * @param name - The name of the option to check.
         * @returns `true` if the option is present, `false` otherwise.
         * @since 1.0.0
         */
        has: (name: string): boolean => {
            const normalizedKey = normalizeName<OptionName>(name);
            return this.#_options.has(normalizedKey);
        },

        /**
         * Lists all options present in this context.
         *
         * Returns one entry per stored option, with the option's canonical
         * name as `key` and its coerced value as `value`. Useful for
         * diagnostic output and serialization.
         *
         * @returns An array of `{ key, value }` objects.
         * @since 1.0.0
         */
        list: () => {
            return Array.from(this.#_options.values()).map(e => {
                return { key: e.definition.name, value: e.value };
            })
        }
    }
}

export default CommandContext;