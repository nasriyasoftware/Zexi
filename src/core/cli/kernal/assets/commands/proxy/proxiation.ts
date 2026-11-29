import type { CLIProxyType } from "./types";

/**
 * CLI Command Proxiation
 * ---------------------
 *
 * Represents the proxy integration state of a {@link CLICommand}.
 *
 * Each `CLICommand` owns an independent `CLIProxiation` instance, which
 * records whether the command has been designated as the target of a
 * {@link ZexiCLIProxy} and, if so, which integration strategy should be
 * applied.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * `CLIProxiation` is an internal configuration object used to mark commands
 * that belong to an application being incorporated into another CLI
 * application's command hierarchy.
 *
 * It does not perform proxy integration itself. Instead, it stores the
 * integration type assigned by the command manager and exposes that state
 * to the CLI infrastructure.
 *
 * ---------------------------------------------------------------------
 * 🔷 OWNERSHIP AND LIFECYCLE
 * ---------------------------------------------------------------------
 *
 * Every {@link CLICommand} creates its own `CLIProxiation` instance.
 *
 * Its lifecycle follows the command's proxy attachment:
 *
 * 1. **Initial state** — before proxy attachment, `enabled` is `false` and
 *    `type` is `undefined`.
 *
 * 2. **Assignment** — when the command is attached as the target of a
 *    {@link ZexiCLIProxy}, {@link CLICommandManager.add} assigns the proxy's
 *    integration type.
 *
 * 3. **Configured state** — after assignment, `enabled` is `true` and
 *    `type` contains the assigned integration type.
 *
 * The type can only be assigned once. Subsequent assignments throw an
 * error, even when the requested type is identical to the existing type.
 *
 * ---------------------------------------------------------------------
 * 🔷 PROXY TYPES
 * ---------------------------------------------------------------------
 *
 * The supported integration types are defined by {@link CLIProxyType}:
 *
 * - `'delegator'` — marks a command as a delegator proxy target.
 * - `'dispatcher'` — marks a command as a dispatcher proxy target.
 *
 * The selected type is retained and exposed without transformation.
 *
 * ---------------------------------------------------------------------
 * 🔷 CONSUMERS
 * ---------------------------------------------------------------------
 *
 * The stored state is consumed by several parts of the CLI infrastructure:
 *
 * - **CLICommandManager** — assigns the proxy type when attaching a proxy
 *   target command.
 *
 * - **Command runner** — reads `enabled` and `type` during command traversal
 *   to determine proxy-specific execution and command resolution behavior.
 *
 * - **CLICommand.cmdChain** — uses the type to include proxy provenance in
 *   development diagnostics.
 *
 * - **CLICommand.help** — uses dispatcher proxiation to resolve the
 *   appropriate displayed command path.
 *
 * - **CLICommand.onRun** — allows a proxied application root to expose its
 *   application-level startup handler even after being attached to another
 *   command.
 *
 * ---------------------------------------------------------------------
 * 🔷 PUBLIC ACCESS
 * ---------------------------------------------------------------------
 *
 * The class exposes two getters:
 *
 * - {@link enabled} — indicates whether a proxy type has been assigned.
 * - {@link type} — returns the assigned integration type, or `undefined`
 *   when the command has not been configured for proxy integration.
 *
 * The `type` setter provides the one-time assignment mechanism.
 *
 * There is no operation for clearing or replacing an assigned type.
 *
 * ---------------------------------------------------------------------
 * 🔷 IMPLEMENTATION NOTES
 * ---------------------------------------------------------------------
 *
 * - Each instance belongs to one `CLICommand`.
 * - The initial state is unconfigured.
 * - The proxy type is assigned by the command manager during proxy attachment.
 * - Assignment is permanent for the lifetime of the instance.
 * - Reassigning the type throws an `Error`.
 * - The class stores configuration only; proxy execution and integration
 *   remain responsibilities of the CLI infrastructure.
 *
 * @since 1.0.0
 */
export class CLIProxiation {
    /**
     * The proxy integration type assigned to this command.
     *
     * Remains `undefined` until the command is attached as a proxy target.
     * Once assigned, the value cannot be replaced.
     *
     * @type {CLIProxyType | undefined}
     */
    #_type: CLIProxyType | undefined;

    /**
     * Indicates whether proxy integration has been configured.
     *
     * Returns `true` once a proxy type has been assigned to this instance.
     *
     * @returns {boolean}
     * `true` if a proxy type has been assigned; otherwise, `false`.
     *
     * @since 1.0.0
     */
    get enabled(): boolean { return this.#_type !== undefined; }

    /**
     * Gets the assigned proxy integration type.
     *
     * Returns the type selected when this command was attached as a proxy
     * target. Returns `undefined` while the command remains unconfigured.
     *
     * @returns {CLIProxyType | undefined}
     * The assigned proxy integration type, or `undefined`.
     *
     * @since 1.0.0
     */
    get type(): CLIProxyType | undefined { return this.#_type; }

    /**
     * Assigns the proxy integration type.
     *
     * Used by {@link CLICommandManager.add} when attaching a command as the
     * target of a {@link ZexiCLIProxy}.
     *
     * ---------------------------------------------------------------------
     * 🔷 ONE-TIME ASSIGNMENT
     * ---------------------------------------------------------------------
     *
     * The type can only be assigned while this instance is unconfigured.
     * Once assigned, any subsequent assignment throws an error, regardless
     * of whether the requested type matches the existing type.
     *
     * This ensures that a command's proxy integration strategy cannot be
     * changed after attachment.
     *
     * @param {CLIProxyType} type
     * The proxy integration type to assign.
     *
     * @throws {Error}
     * If a proxy integration type has already been assigned.
     *
     * @since 1.0.0
     */
    set type(type: CLIProxyType) {
        if (this.#_type) {
            throw new Error(`Invariant violation: Unable to set proxiation type to "${type}" because it has already been set to "${this.#_type}"`);
        }

        this.#_type = type;
    }
}