import { ZexiCLIProxy } from "../../proxy";
import { ZexiCommand } from "../../types";
import { ZexiCLICommand } from "../zexi.cli.cmd";
import { ZexiCommandSymbol } from "../../../keys";
import type CLICommand from "./cli.command";
import type { CommandName } from "../../../../types/types";
import type { CommandMode } from "../types";

/**
 * Validation Result
 * -----------------
 *
 * The discriminated return shape used by every validator in
 * {@link CLICommandManager.#_validate}. `valid` is the discriminator; when
 * `false`, `message` carries the human-readable reason.
 *
 * @since 1.0.0
 */
type ValidateResult = {
    valid: boolean;
    message: string | undefined;
}

/**
 * CLI Command Manager
 * -------------------
 *
 * Owns the child-command tree of one static {@link CLICommand}. The manager
 * is the single source of truth for what children a command has, how they're
 * looked up at runtime, and how they're enumerated for help output.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * Each static {@link CLICommand} constructs a `CLICommandManager` in its
 * constructor. The manager holds two collections:
 *
 * - {@link #_data} — a name-keyed map of native child commands.
 * - {@link #_proxies} — an ordered array of attached {@link ZexiCLIProxy}
 *   envelopes.
 *
 * The manager is responsible for:
 *
 * - validating that a candidate child or proxy can be attached without
 *   creating name conflicts (via {@link #_validate})
 * - attaching the child/proxy, setting its owner and (for proxies) its
 *   proxiation metadata
 * - resolving a pending command word to a concrete {@link CLICommand} at
 *   runtime (via {@link find})
 * - enumerating all user-visible children for help output (via
 *   {@link visibleChildren})
 *
 * ---------------------------------------------------------------------
 * 🔷 CHILD MODEL
 * ---------------------------------------------------------------------
 *
 * Two kinds of children can be attached:
 *
 * - **Native subcommands** — instances of {@link ZexiCLICommand} wrapped
 *   around a {@link CLICommand}. Stored in {@link #_data} keyed by the
 *   command's canonical name.
 *
 * - **Proxies** — {@link ZexiCLIProxy} envelopes wrapping a target
 *   {@link ZexiApp}. Stored in {@link #_proxies} in insertion order. The
 *   proxy itself is invisible at runtime; its target app's commands are
 *   exposed either under the app's own name (delegator) or as siblings of
 *   the manager's owner (dispatcher).
 *
 * ---------------------------------------------------------------------
 * 🔷 LOOKUP MODEL
 * ---------------------------------------------------------------------
 *
 * {@link find} resolves a set of candidate names against the manager's
 * children. The lookup walks native subcommands first, then proxies. For
 * delegator proxies, the target app's root command matches on its own name
 * or aliases. For dispatcher proxies, the lookup recurses into the target
 * app's own {@link CLICommandManager}.
 *
 * The first match wins. Subsequent managers and proxies are not consulted
 * once a match is found.
 *
 * ---------------------------------------------------------------------
 * 🔷 VALIDATION MODEL
 * ---------------------------------------------------------------------
 *
 * Every `add` call runs the candidate through {@link #_validate} before
 * attaching. Validation detects:
 *
 * - name or alias collisions with already-attached children or proxy target
 *   commands
 * - attempts to re-attach an already-finalized command (see "Open question"
 *   below — this check is being phased out)
 * - for dispatcher proxies, name collisions between the target app's
 *   subcommands and the manager's existing children
 *
 * Validation returns a {@link ValidateResult}; the caller throws on
 * `valid === false`.
 *
 * ---------------------------------------------------------------------
 * 🔷 PROXIATION PROPAGATION
 * ---------------------------------------------------------------------
 *
 * When a proxy is attached via {@link add}, the manager sets two fields on
 * the target app's root command:
 *
 * - `cmd.set.owner(this.#_owner)` — establishes the ownership chain used by
 *   {@link CLICommand.cmdChain} and {@link CLICommand.help}.
 * - `cmd.proxiation.type = proxy.type` — records whether this command is a
 *   delegator or dispatcher target. Read by the runner to fire the target
 *   app's `onRun` and by {@link CLICommand.cmdChain} for dev-env provenance
 *   rendering.
 *
 * @since 1.0.0
 */
export class CLICommandManager {
    /**
     * The static command that owns this manager.
     *
     * Set once at construction. Children attached via {@link add} have their
     * `owner` field set to this command, establishing the parent chain walked
     * by {@link CLICommand.cmdChain} and {@link CLICommand.help}.
     *
     * @since 1.0.0
     */
    readonly #_owner: CLICommand<'static'>;

    /**
     * Native child commands, keyed by canonical name.
     *
     * Populated by {@link add} when a {@link ZexiCLICommand} is attached.
     * Iteration order matches insertion order, which is preserved by the
     * native `Map` implementation.
     *
     * Exposed read-only via {@link data}.
     *
     * @since 1.0.0
     */
    readonly #_data = new Map<string, CLICommand<CommandMode>>();

    /**
     * Attached proxy envelopes, in insertion order.
     *
     * Populated by {@link add} when a {@link ZexiCLIProxy} is attached.
     * Unlike {@link #_data}, this is an array (not a name-keyed map) because
     * proxies have no name of their own — they're identified by their target
     * app, but multiple dispatcher proxies can target different apps whose
     * names are irrelevant to the dispatch behavior.
     *
     * @since 1.0.0
     */
    readonly #_proxies: ZexiCLIProxy[] = [];

    /**
     * Creates a manager for one static command.
     *
     * @param owner The static command that owns this manager. Children
     * attached via {@link add} will have their `owner` field set to this
     * command.
     * @since 1.0.0
     */
    constructor(owner: CLICommand<'static'>) {
        this.#_owner = owner;
    }

    /**
     * Validation Routines
     * -------------------
     *
     * Grouped validators that determine whether a candidate child or proxy can
     * be attached to this manager without creating conflicts.
     *
     * Every validator returns a {@link ValidateResult}. The caller
     * ({@link add}) throws on `valid === false` with the validator's message.
     *
     * ---------------------------------------------------------------------
     * 🔷 VALIDATION ORDER
     * ---------------------------------------------------------------------
     *
     * 1. **Finalization check** — the candidate must not already be attached
     *    elsewhere. (Being phased out — see "Open question" in the class
     *    doc.)
     *
     * 2. **Name/alias collision check** — the candidate's name and aliases
     *    must not collide with anything already reachable through this
     *    manager, including native children, delegator target apps, and
     *    dispatcher-lifted subcommands.
     *
     * @since 1.0.0
     */
    readonly #_validate = {
        /**
         * Response Constructors
         * --------------------
         *
         * Small helpers that build {@link ValidateResult} instances with the
         * correct shape. Centralizes the result construction so validators
         * stay readable.
         *
         * @since 1.0.0
         */
        responses: {
            /**
             * Builds a success result with no message.
             */
            ok: () => ({ valid: true, message: undefined }),

            /**
             * Builds a failure result with the supplied message.
             *
             * @param message The human-readable reason for the failure.
             */
            err: (message: string) => ({ valid: false, message }),
        },

        /**
         * Match a Candidate Command Against Existing Children
         * ---------------------------------------------------
         *
         * Runs the candidate's name and aliases through {@link find} to detect
         * collisions with anything already reachable through this manager.
         *
         * ---------------------------------------------------------------------
         * 🔷 MATCH OUTCOMES
         * ---------------------------------------------------------------------
         *
         * - No match → success.
         * - Match whose owner is a different command → failure. The candidate
         *   is already attached as a subcommand elsewhere; the error includes
         *   the candidate's {@link CLICommand.cmdChain} for context.
         * - Match whose owner is this manager's owner → failure. The candidate
         *   is already registered here.
         *
         * @param command The candidate command to check.
         * @returns A {@link ValidateResult} indicating whether the candidate
         * can be attached.
         * @since 1.0.0
         */
        cmdMatcher: (command: CLICommand<CommandMode>): ValidateResult => {
            const { ok, err } = this.#_validate.responses;
            const match = this.find([command.name, ...command.aliases]);

            if (!match) {
                return ok();
            }

            if (match.owner && match.owner !== this.#_owner) {
                return err(`Command "${command.name}" is already registered as a subcommand:\n${command.cmdChain}`);
            }

            return err(`Command "${command.name}" is already registered.`);
        },

        /**
         * Validate a Native Subcommand Candidate
         * --------------------------------------
         *
         * Checks that a {@link ZexiCLICommand} is not already attached
         * elsewhere, then delegates to {@link cmdMatcher} for name/alias
         * collision detection.
         *
         * @param entry The public command wrapper to validate.
         * @returns A {@link ValidateResult}.
         * @since 1.0.0
         */
        command: (entry: ZexiCLICommand): ValidateResult => {
            const { err } = this.#_validate.responses;

            if (ZexiCLICommand.isFinalized(entry)) {
                return err(`Command "${entry.name}" is already attached and cannot be reused`);
            }

            const command = ZexiCLICommand.accessCMD(entry, ZexiCommandSymbol)!;
            return this.#_validate.cmdMatcher(command);
        },

        /**
         * Validate a Proxy Candidate
         * --------------------------
         *
         * Checks that a {@link ZexiCLIProxy}'s target app is not already
         * attached elsewhere, then validates name collisions according to the
         * proxy type:
         *
         * - **Delegator** — the target app's root command (exposed under its
         *   own name) must not collide with anything reachable through this
         *   manager.
         *
         * - **Dispatcher** — each of the target app's top-level subcommands
         *   (which will be lifted to become siblings of this manager's owner)
         *   must not collide. Every lifted subcommand is checked individually;
         *   the first collision fails the whole validation.
         *
         * @param entry The proxy envelope to validate.
         * @returns A {@link ValidateResult}.
         * @since 1.0.0
         */
        proxy: (entry: ZexiCLIProxy): ValidateResult => {
            const { ok, err } = this.#_validate.responses;

            if (ZexiCLICommand.isFinalized(entry.app)) {
                return err(`The proxied app "${entry.app.name}" is already registered.`);
            }

            const command = ZexiCLICommand.accessCMD(entry.app, ZexiCommandSymbol)!;
            if (entry.type === 'delegator') {
                return this.#_validate.cmdMatcher(command);
            }

            if (entry.type === 'dispatcher') {
                for (const cmd of command.commands.data.values()) {
                    const res = this.#_validate.cmdMatcher(cmd);
                    if (res.valid === false) {
                        return res;
                    }
                }
            }

            return ok();
        }
    }

    /**
     * Look Up a Command by Name or Alias
     * ----------------------------------
     *
     * Resolves a set of candidate names against this manager's children. The
     * lookup walks native subcommands first, then proxies (delegator target
     * apps and dispatcher-lifted subcommands). The first match wins.
     *
     * ---------------------------------------------------------------------
     * 🔷 LOOKUP ORDER
     * ---------------------------------------------------------------------
     *
     * 1. Native children in {@link #_data} (insertion order).
     * 2. Proxies in {@link #_proxies} (insertion order):
     *    - Delegator: matches if the target app's root name or aliases hit.
     *    - Dispatcher: recurses into the target app's own
     *      {@link CLICommandManager.find}.
     *
     * ---------------------------------------------------------------------
     * 🔷 EMPTY INPUT
     * ---------------------------------------------------------------------
     *
     * If `names` is empty, no inner loop iterates and the method returns
     * `null` without consulting proxies.
     *
     * @param names The names to look up. The candidate set is treated as a
     * disjunction: any match returns the corresponding command.
     * @returns The matched command, or `null` if no name in the set matches
     * any child.
     * @since 1.0.0
     */
    find(names: CommandName[]): CLICommand<CommandMode> | null {
        const aliases = new Set<CommandName>(names);

        for (const command of this.#_data.values()) {
            for (const name of aliases) {
                if (command.name === name || command.aliases.includes(name)) {
                    return command;
                }
            }
        }

        for (const proxy of this.#_proxies) {
            const command = ZexiCLICommand.accessCMD(proxy.app, ZexiCommandSymbol)!;

            if (proxy.type === 'delegator') {
                // Match aliases by the delegated command name.
                for (const name of aliases) {
                    if (command.name === name || command.aliases.includes(name)) {
                        return command;
                    }
                }
            } else if (proxy.type === 'dispatcher') {
                // Match aliases by the proxy's lifted commands. Continue to the next
                // proxy on no match so multiple dispatcher proxies are all consulted.
                const hit = command.commands.find(Array.from(aliases));
                if (hit) { return hit };
            }
        }

        return null;
    }

    /**
     * Attach a Child Command or Proxy
     * -------------------------------
     *
     * Validates and attaches a {@link ZexiCLICommand} (native subcommand) or
     * {@link ZexiCLIProxy} (delegator or dispatcher) to this manager.
     *
     * ---------------------------------------------------------------------
     * 🔷 ATTACHMENT SIDE EFFECTS
     * ---------------------------------------------------------------------
     *
     * - **Native subcommand**: sets `cmd.set.owner(this.#_owner)` to
     *   establish the ownership chain, then stores the underlying
     *   {@link CLICommand} in {@link #_data} keyed by canonical name.
     *
     * - **Proxy**: sets both `cmd.set.owner(this.#_owner)` and
     *   `cmd.proxiation.type = proxy.type` on the target app's root command,
     *   then pushes the proxy envelope onto {@link #_proxies}.
     *
     * ---------------------------------------------------------------------
     * 🔷 VALIDATION
     * ---------------------------------------------------------------------
     *
     * The candidate is run through {@link #_validate.command} or
     * {@link #_validate.proxy} before any mutation occurs. On validation
     * failure, the manager is left unmodified and an {@link Error} is thrown
     * with the validator's message.
     *
     * @param command The {@link ZexiCLICommand} or {@link ZexiCLIProxy} to
     * attach.
     * @throws {Error} If validation fails (name collision, already-attached
     * candidate, or other validator-detected conflict).
     * @since 1.0.0
     */
    add(command: ZexiCommand) {
        if (command instanceof ZexiCLICommand) {
            const validity = this.#_validate.command(command);
            if (!validity.valid) { throw new Error(validity.message); }

            const cmd = ZexiCLICommand.accessCMD(command, ZexiCommandSymbol)!;

            cmd.set.owner(this.#_owner);
            this.#_data.set(command.name, cmd);
        } else if (command instanceof ZexiCLIProxy) {
            const validity = this.#_validate.proxy(command);
            if (!validity.valid) { throw new Error(validity.message); }

            const cmd = ZexiCLICommand.accessCMD(command.app, ZexiCommandSymbol)!;

            cmd.set.owner(this.#_owner);
            cmd.proxiation.type = command.type;

            this.#_proxies.push(command);
        }
    }

    /**
     * Gets the native child-command map.
     *
     * Returns {@link #_data} directly (not a copy). Callers that iterate
     * during attachment should be aware that the map mutates as children are
     * added. Includes only native subcommands — proxies are kept separately
     * in {@link #_proxies} and are not visible through this getter.
     *
     * For a flat enumeration of all user-visible children including
     * proxy-exposed commands, use {@link visibleChildren} instead.
     *
     * @returns The native child-command map, keyed by canonical name.
     * @since 1.0.0
     */
    get data(): Map<string, CLICommand<CommandMode>> { return this.#_data; }

    /**
     * Visible Children of this Command's Tree
     * --------------------------------------
     *
     * Returns a flat, ordered list of every command a user can reach as a
     * direct child of this command's tree, regardless of how it was
     * registered:
     *
     * - Native subcommands (from {@link #_data})
     * - Delegator proxy target apps (rendered under their own name)
     * - Dispatcher proxy lifted subcommands (rendered as siblings of this
     *   command)
     *
     * Each entry carries provenance metadata used only for dev-mode display
     * (the `via:<provenance>` marker in {@link CLICommand.cmdChain} and the
     * `Subcommands:` section of {@link CLICommand.help}).
     *
     * Proxies themselves never appear in the list — only their target
     * commands, indistinguishable from native subcommands in production
     * output.
     *
     * ---------------------------------------------------------------------
     * 🔷 ORDER
     * ---------------------------------------------------------------------
     *
     * Entries are returned in insertion order: native subcommands first
     * (in the order they were attached), then proxy-exposed commands (in
     * proxy-attachment order, with dispatcher-lifted subcommands in their
     * target app's internal order). Callers that want alphabetical order
     * should sort the result themselves.
     *
     * @returns An array of `{ cmd, provenance }` entries in insertion order.
     * @since 1.0.0
     */
    get visibleChildren(): Array<{ cmd: CLICommand<CommandMode>; provenance: 'native' | 'delegator' | 'dispatcher' }> {
        const result: Array<{ cmd: CLICommand<CommandMode>; provenance: 'native' | 'delegator' | 'dispatcher' }> = [];

        // Native subcommands
        for (const cmd of this.#_data.values()) {
            result.push({ cmd, provenance: 'native' });
        }

        for (const proxy of this.#_proxies) {
            const targetRoot = ZexiCLICommand.accessCMD(proxy.app, ZexiCommandSymbol)!;

            if (proxy.type === 'delegator') {
                // The target app's root command appears under its own name
                result.push({ cmd: targetRoot, provenance: 'delegator' });
            } else {
                // Dispatcher: each of the target app's top-level subcommands is lifted
                if (targetRoot.mode === 'static') {
                    for (const lifted of targetRoot.commands!.data.values()) {
                        result.push({ cmd: lifted, provenance: 'dispatcher' });
                    }
                }
            }
        }

        return result;
    }
}

export default CLICommandManager;