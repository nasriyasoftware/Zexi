import type { ZexiTerminalInteractionsCore } from "../interactions";

/**
 * ---------------------------------------------------------------------
 * 🔷 TERMINAL FEATURE
 * ---------------------------------------------------------------------
 *
 * Abstract base class for terminal interaction features.
 *
 * Provides a shared foundation for feature implementations that require
 * access to the owning terminal's interaction operations.
 *
 * Rather than having individual features manage or receive terminal
 * infrastructure independently, this class centralizes access to the
 * `ZexiTerminalInteractionsCore` instance.
 *
 * Concrete features extend this class and use the inherited `core`
 * property to perform terminal operations, such as creating dynamic
 * terminal entries.
 *
 * ---------------------------------------------------------------------
 * 🔷 ARCHITECTURE
 * ---------------------------------------------------------------------
 *
 * Terminal features separate interaction-specific behavior from the
 * infrastructure required to support it.
 *
 * Each feature is responsible for its own interaction lifecycle,
 * presentation, input handling, and validation. Operations requiring
 * access to shared terminal infrastructure are delegated through the
 * inherited core instance.
 *
 * This keeps feature implementations focused on their respective
 * responsibilities while maintaining a consistent integration point
 * with the terminal.
 *
 * ---------------------------------------------------------------------
 * 🔷 DEPENDENCY OWNERSHIP
 * ---------------------------------------------------------------------
 *
 * The core instance is supplied when a feature is constructed and retained
 * for the lifetime of that feature instance.
 *
 * The feature does not create, replace, or dispose of the core. Its
 * ownership and lifecycle remain the responsibility of the terminal
 * interaction system.
 *
 * ---------------------------------------------------------------------
 * 🔷 EXTENDING TERMINAL FEATURE
 * ---------------------------------------------------------------------
 *
 * Concrete features should extend this class and forward their core
 * dependency to `super()`.
 *
 * ```ts
 * class ExampleFeature extends TerminalFeature {
 *     constructor(core: ZexiTerminalInteractionsCore) {
 *         super(core);
 *     }
 *
 *     async execute() {
 *         const entry = await this.core.createEntry({
 *             value: 'Working...'
 *         });
 *
 *         return entry;
 *     }
 * }
 * ```
 *
 * @internal
 * @since 1.0.4
 */
export abstract class TerminalFeature {
    /**
     * Shared interaction core belonging to the owning terminal.
     *
     * Provides access to the terminal operations required by concrete
     * feature implementations.
     *
     * The reference is established during construction and remains
     * associated with the feature instance. Features must not replace
     * or independently manage this dependency.
     *
     * @internal
     * @since 1.0.4
     */
    readonly core: ZexiTerminalInteractionsCore;

    /**
     * Initializes a terminal feature with its owning terminal's interaction
     * core.
     *
     * Retains the supplied core instance so concrete feature implementations
     * can access shared terminal operations through the inherited `core`
     * property.
     *
     * The constructor does not create or initialize terminal infrastructure.
     * Dependency creation and lifecycle management remain the responsibility
     * of the owning terminal interaction system.
     *
     * @param core - Interaction core associated with the owning terminal.
     *
     * @internal
     * @since 1.0.4
     */
    constructor(core: ZexiTerminalInteractionsCore) {
        this.core = core;
    }
}