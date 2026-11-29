import CLIOption from "../../option/option";
import { ZexiCommandSymbol } from "../../keys";
import type CLICommand from "./assets/cli.command";
import type { ZexiCommand } from "../types";
import type { OptionDataType, CLIOptionParams } from "../../option/types";
import type { CommandMode, CLICommandHandler, CLICommandMiddlewareHandler } from "./types";
import type { CommandContext } from "../../runner/context/cmd.context";
import type { CLICommandManager } from "./assets/cli.cmd.manager";

/**
 * Zexi Command Controller
 * -----------------------
 *
 * The public-facing controller for configuring and managing a Zexi CLI
 * command. Generic over {@link CommandMode} (`'static' | 'dynamic'`), which
 * determines whether the underlying command may contain subcommands.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * `ZexiCommandController` provides the configuration interface exposed to
 * application code when defining a CLI command.
 *
 * It wraps an internal {@link CLICommand} instance and delegates command
 * configuration operations to that instance while enforcing controller-level
 * lifecycle restrictions.
 *
 * The controller is responsible for:
 *
 * - registering lifecycle and execution handlers (`onSeen`, `onAction`)
 * - registering middleware through {@link use}
 * - configuring command metadata (description and aliases)
 * - registering command options through {@link addOptions}
 * - attaching subcommands through {@link addCommands}
 * - exposing the underlying command through {@link cmd}
 * - tracking command finalization and preventing subsequent modifications
 * - authorizing internal command operations through {@link auth}
 *
 * Application code interacts with commands through this controller rather
 * than directly managing their internal {@link CLICommand} instances.
 *
 * ---------------------------------------------------------------------
 * 🔷 UNDERLYING COMMAND
 * ---------------------------------------------------------------------
 *
 * Each controller owns a single {@link CLICommand} instance, supplied through
 * the constructor and retained in the private `#_cmd` field.
 *
 * The controller does not create or clone the underlying command. All
 * configuration operations ultimately affect the same command instance.
 *
 * The {@link cmd} getter exposes that underlying instance, while the
 * controller's public methods provide the intended configuration interface.
 *
 * The controller's generic parameter `M` is preserved throughout its
 * relationship with the underlying command:
 *
 * - `ZexiCommandController<'static>` controls a static command.
 * - `ZexiCommandController<'dynamic>` controls a dynamic command.
 *
 * ---------------------------------------------------------------------
 * 🔷 LIFECYCLE MODEL
 * ---------------------------------------------------------------------
 *
 * A command controller has two lifecycle states:
 *
 * - **Configurable** — the command has not yet been finalized and may be
 *   modified through configuration methods.
 *
 * - **Finalized** — the command has been registered to the CLI and its
 *   configuration is considered immutable through the controller.
 *
 * The lifecycle is tracked by the private `#_finalized` field and exposed
 * through the {@link finalized} getter.
 *
 * Finalization is performed by assigning `true` to the {@link finalized}
 * setter. Once finalized:
 *
 * - metadata cannot be modified
 * - options cannot be added
 * - subcommands cannot be attached
 * - further finalization attempts are rejected
 *
 * Configuration methods that explicitly enforce finalization throw an
 * `Error` when called after finalization.
 *
 * Handler registration methods (`onSeen`, `onAction`, and {@link use}) and
 * {@link auth} delegate to their respective underlying mechanisms and do not
 * independently check the controller's finalized state.
 *
 * Finalization therefore represents a controller-level configuration
 * boundary, not a universal interception mechanism for every possible
 * mutation of the underlying command.
 *
 * ---------------------------------------------------------------------
 * 🔷 HANDLER REGISTRATION
 * ---------------------------------------------------------------------
 *
 * The controller exposes two command lifecycle/execution handler
 * registration methods:
 *
 * - {@link onSeen} — registers a handler that executes whenever the command
 *   is encountered during command resolution, regardless of whether it is
 *   the final executable command.
 *
 * - {@link onAction} — registers the command's executable action, which runs
 *   after middleware completes successfully.
 *
 * A command may have at most one action. The underlying command enforces
 * this restriction and rejects action registration when an action already
 * exists or when the command is a delegation command.
 *
 * Handler execution and ordering are managed by the command runner; the
 * controller only registers the handlers.
 *
 * ---------------------------------------------------------------------
 * 🔷 MIDDLEWARE REGISTRATION
 * ---------------------------------------------------------------------
 *
 * {@link use} registers a middleware function on the underlying command.
 *
 * Middleware functions participate in the command's execution pipeline and
 * are executed sequentially before the command's action or delegation.
 *
 * Each middleware receives:
 *
 * - the command's {@link CommandContext}
 * - a termination function that allows it to stop further pipeline execution
 *   and provide a termination result
 *
 * Middleware is commonly used for validation, authorization, preprocessing,
 * and other operations that must complete before command execution proceeds.
 *
 * The controller delegates middleware registration and validation to the
 * underlying command.
 *
 * ---------------------------------------------------------------------
 * 🔷 COMMAND CONFIGURATION
 * ---------------------------------------------------------------------
 *
 * The controller provides methods for configuring command metadata:
 *
 * - {@link setDescription} — sets or clears the command description.
 * - {@link setAliases} — replaces the command's aliases.
 *
 * These methods enforce the finalized-state restriction before modifying
 * the underlying command.
 *
 * A command description may be cleared by passing `undefined` or `null`.
 *
 * Passing `undefined` or `null` to {@link setAliases} is not supported by
 * its declared parameter type. An empty array can be supplied to clear
 * existing aliases.
 *
 * Validation and normalization of metadata values are delegated to the
 * underlying command's corresponding setters.
 *
 * ---------------------------------------------------------------------
 * 🔷 OPTION MANAGEMENT
 * ---------------------------------------------------------------------
 *
 * {@link addOptions} registers one or more options on the underlying command.
 *
 * Both a single option definition and an array of definitions are accepted.
 * Each definition is converted into a {@link CLIOption} instance before
 * being added to the command's option manager.
 *
 * Option registration follows these steps:
 *
 * 1. Verify that the controller has not been finalized.
 *
 * 2. Normalize the supplied input into an array of option definitions.
 *
 * 3. Construct a {@link CLIOption} instance for each definition, allowing
 *    the option implementation to validate and normalize its parameters.
 *
 * 4. Check the existing option manager for conflicting option names or
 *    abbreviations.
 *
 * 5. Add the newly created options to the command's option manager.
 *
 * Duplicate detection is performed against options already registered on
 * the command. The method also uses a `Set` to collect the newly created
 * option instances before registration.
 *
 * If a conflict is detected against an existing option, registration is
 * aborted with an error.
 *
 * Successful registration returns the current controller instance,
 * allowing method chaining.
 *
 * ---------------------------------------------------------------------
 * 🔷 SUBCOMMAND MANAGEMENT
 * ---------------------------------------------------------------------
 *
 * {@link addCommands} attaches one or more commands to the underlying
 * command through its {@link CLICommandManager}.
 *
 * This operation is only supported by static commands.
 *
 * A dynamic command cannot contain subcommands and attempting to attach
 * commands to one results in an error.
 *
 * Both a single {@link ZexiCommand} and an array of commands are accepted.
 * Each supplied command is passed to the underlying command manager for
 * registration.
 *
 * The command manager is responsible for enforcing the command-tree
 * invariants, including:
 *
 * - preventing commands from being attached when they are already owned
 *   and cannot be reused
 * - enforcing restrictions on the number of dynamic commands
 * - maintaining command ownership and registration relationships
 *
 * Successful registration returns the current controller instance,
 * allowing method chaining.
 *
 * ---------------------------------------------------------------------
 * 🔷 AUTHORIZATION
 * ---------------------------------------------------------------------
 *
 * {@link auth} verifies whether a supplied authorization symbol matches
 * {@link ZexiCommandSymbol}.
 *
 * The method is used by internal command operations to verify that a
 * caller possesses the required authorization token.
 *
 * Authorization succeeds only when the supplied symbol is exactly
 * {@link ZexiCommandSymbol}. Missing or different symbols are rejected.
 *
 * This is an internal capability check rather than a user authentication
 * mechanism.
 *
 * ---------------------------------------------------------------------
 * 🔷 INTERNAL ACCESS
 * ---------------------------------------------------------------------
 *
 * The {@link cmd} getter exposes the underlying {@link CLICommand} instance.
 *
 * The {@link finalized} getter exposes the controller's current lifecycle
 * state.
 *
 * The {@link finalized} setter allows the owning CLI registration process
 * to finalize the controller.
 *
 * Finalization is one-way: the setter only accepts `true`, and there is no
 * supported operation for reverting a finalized controller to a
 * configurable state.
 *
 * ---------------------------------------------------------------------
 * 🔷 IMPLEMENTATION NOTES
 * ---------------------------------------------------------------------
 *
 * - The underlying command instance is retained by reference.
 * - The controller does not duplicate command state.
 * - Configuration operations delegate validation and storage to the
 *   underlying command and its managers.
 * - Metadata, option, and subcommand configuration methods enforce
 *   controller finalization.
 * - Handler and middleware registration delegate directly to the
 *   underlying command.
 * - Option definitions are instantiated before being registered.
 * - Subcommand ownership and structural validation are handled by
 *   {@link CLICommandManager}.
 * - The controller's generic mode parameter preserves the underlying
 *   command's static/dynamic type.
 * - Methods returning `this` support fluent command configuration.
 *
 * @template M - The command mode (`'static' | 'dynamic'`).
 *
 * @since 1.0.0
 */
export class ZexiCommandController<M extends CommandMode> {
    readonly #_cmd: CLICommand<M>;
    #_finalized = false;

    constructor(cmd: CLICommand<M>) {
        this.#_cmd = cmd;
    }

    /**
     * Registers a handler that runs every time this command is encountered
     * during command resolution, regardless of whether it is the final
     * command being executed.
     *
     * This is useful for:
     * - Logging
     * - Global option handling (e.g. --verbose)
     * - Side effects that should occur when the command is part of the path
     *
     * The handler receives a fully constructed {@link CommandContext}
     * scoped to this command.
     *
     * @param {CLICommandHandler} handler - The handler to execute when the command is seen.
     */
    onSeen(handler: CLICommandHandler) {
        this.#_cmd.set.handler.onSeen(handler);
    }

    /**
     * Sets the action handler for this command.
     *
     * The action is executed after all middleware functions complete,
     * provided that execution was not terminated.
     *
     * A command can have at most one action.
     *
     * This method cannot be used on delegation commands.
     *
     * @param {CLICommandHandler} handler - The action handler.
     *
     * @throws {Error} If an action is already defined.
     * @throws {Error} If the command is a delegator.
     */
    onAction(handler: CLICommandHandler) {
        this.#_cmd.set.handler.onAction(handler);
    }

    /**
     * Registers a middleware function for this command.
     *
     * Middleware functions are executed sequentially before the command's
     * action or delegation. Each middleware receives the command context
     * and a `terminate` function.
     *
     * By default, execution continues to the next middleware. A middleware
     * can explicitly stop execution by calling `terminate(...)`.
     *
     * Middleware is typically used for:
     * - Validation
     * - Authorization
     * - Preprocessing
     *
     * @param {CLICommandMiddlewareHandler} fn - The middleware function.
     *
     * @throws {Error} If the middleware is not a function.
     */
    use(fn: CLICommandMiddlewareHandler) {
        this.#_cmd.use(fn);
    }

    /**
     * Sets the description of the command.
     *
     * If the description is omitted or set to null, then the description of the command will be set to undefined.
     *
     * @throws {Error} If the command is already finalized.
     *
     * @param {string | null} [description] - The description of the command.
     */
    setDescription(description?: string | null) {
        if (this.#_finalized) { throw new Error('Cannot modify a finalized command'); }

        if (description === undefined || description === null) {
            this.#_cmd.set.description(undefined);
            return;
        }

        this.#_cmd.set.description(description);
    }

    /**
     * Sets the aliases of the command.
     *
     * If the aliases is omitted or set to null, then the aliases of the command will be set to an empty array.
     *
     * @throws {Error} If the command is already finalized.
     *
     * @param {string | string[]} [aliases] - The aliases of the command.
     */
    setAliases(aliases: string | string[]) {
        if (this.#_finalized) { throw new Error('Cannot modify a finalized command'); }
        if (!Array.isArray(aliases)) {
            aliases = [aliases];
        }

        this.#_cmd.set.aliases(aliases)
    }

    /**
     * Adds options to the command.
     *
     * If the options is omitted or set to null, then no options will be added.
     *
     * @throws {Error} If the command is already finalized.
     * @throws {Error} If an option with the same name or abbreviation already exists.
     *
     * @param {CLIOptionParams<K> | CLIOptionParams<K>[]} options - The options to add to the command.
     *
     * @returns {this} The current ZexiCommandController object.
     */
    addOptions<K extends OptionDataType>(options: CLIOptionParams<K> | CLIOptionParams<K>[]): this {
        if (this.#_finalized) { throw new Error('Cannot modify a finalized command'); }

        if (!Array.isArray(options)) {
            options = [options];
        }

        // Validate and store user input
        const createdOptions = new Set<CLIOption<K>>();
        for (const opt of options) {
            const option = new CLIOption(opt);
            createdOptions.add(option);
        }

        // Lookup duplicates
        for (const option of createdOptions) {
            const existing = this.#_cmd.options.find([option.name, option.abbrev!]);
            if (existing) {
                throw new Error(`Option with name "${option.name}" or abbreviation "${option.abbrev}" already exists`);
            }
        }

        // Add options
        for (const option of createdOptions) {
            this.#_cmd.options.add(option);
        }

        return this;
    }

    /**
     * Adds commands to the static command.
     *
     * If the command is a dynamic command, then an error will be thrown.
     * If the command is already finalized, then an error will be thrown.
     * If one or more commands are already attached and cannot be reused, then an error will be thrown.
     * If only one dynamic command is allowed per command, and a dynamic command already exists, then an error will be thrown.
     *
     * @param {ZexiCommand | ZexiCommand[]} commands - The commands to add to the static command.
     *
     * @returns {this} The current ZexiCommandController object.
     */
    addCommands(commands: ZexiCommand | ZexiCommand[]): this {
        if (this.#_cmd.mode === 'dynamic') { throw new Error('Cannot add commands to a dynamic command'); }
        const thisCMD = this.#_cmd as CLICommand<'static'>;

        if (this.#_finalized) { throw new Error('Cannot modify a finalized command'); }
        if (!Array.isArray(commands)) {
            commands = [commands];
        }

        for (const command of commands) {
            thisCMD.commands.add(command);
        }

        return this;
    }

    /**
     * Attempts to authorize a given token
     *
     * If no via is given, then false is returned.
     *
     * @param {symbol} [via] - The via to check.
     * @returns {boolean} true if the via is authorized, false otherwise.
     */
    auth(via?: symbol): boolean {
        if (via === ZexiCommandSymbol) { return true; }
        return false;
    }

    /**
     * Gets the underlying command.
     *
     * @returns {CLICommand<M>} The underlying command.
     */
    get cmd(): CLICommand<M> { return this.#_cmd; }

    /**
     * Whether the command is finalized.
     *
     * A command is finalized once it is registered to the CLI.
     * Once finalized, the command cannot be modified further.
     *
     * @returns {boolean} true if the command is finalized, false otherwise.
     */
    get finalized(): boolean { return this.#_finalized; }

    /**
     * Sets whether the command is finalized.
     *
     * If the command is finalized, then it cannot be modified further.
     * Once finalized, the command is registered to the CLI.
     *
     * @throws {Error} If the command is already finalized.
     */
    set finalized(value: true) {
        if (this.#_finalized) { throw new Error('Cannot modify a finalized command'); }
        this.#_finalized = value;
    }
}

export default ZexiCommandController;