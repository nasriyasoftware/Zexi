import ZexiApp from "../../app/app";
import CLICommand from "./assets/cli.command";
import ZexiCommandController from "./zexi.cmd.controller";
import { ZexiCLIProxy } from "../proxy";
import { ZexiCommandSymbol } from "../../keys";
import type { CLIOptionParams, OptionDataType } from "../../option/types";
import type { CLICommandHandler, CLICommandMiddlewareHandler, CommandMode } from "./types";

/**
 * Zexi CLI Command
 * ----------------
 *
 * Represents a command definition in a Zexi CLI application.
 *
 * `ZexiCLICommand` is the command instance returned by the public CLI factory.
 * It provides the consumer-facing API for configuring command metadata,
 * options, subcommands, proxies, middleware, and executable actions.
 *
 * Consumers should create commands through the package's public `cli`
 * factory rather than instantiate this class directly.
 *
 * ---------------------------------------------------------------------
 * 🔷 PUBLIC CREATION
 * ---------------------------------------------------------------------
 *
 * Commands are created through `cli.createCommand()`.
 *
 * The factory is available through either supported package import style:
 *
 * ```ts
 * import { cli } from '@nasriya/zexi';
 *
 * const build = cli.createCommand('build');
 * ```
 *
 * Or through the default package export:
 *
 * ```ts
 * import zexi from '@nasriya/zexi';
 *
 * const build = zexi.cli.createCommand('build');
 * ```
 *
 * By default, commands are created in static mode:
 *
 * ```ts
 * const build = cli.createCommand('build');
 * ```
 *
 * To create a dynamic command, pass `{ isDynamic: true }`:
 *
 * ```ts
 * const checkout = cli.createCommand('checkout', { isDynamic: true });
 * ```
 *
 * The factory translates this option into the command's internal mode.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * Each command represents a node in the application's command hierarchy.
 *
 * Commands can be configured independently and subsequently attached to
 * other commands or registered with a CLI application.
 *
 * The public instance API provides methods for:
 *
 * - setting command descriptions and aliases
 * - registering command-line options
 * - attaching subcommands
 * - incorporating other CLI applications through proxies
 * - registering command-seen handlers
 * - registering middleware
 * - defining executable actions
 *
 * Internally, each instance owns a {@link ZexiCommandController}, which
 * manages the underlying {@link CLICommand} and its configuration lifecycle.
 *
 * Consumers interact with the `ZexiCLICommand` instance rather than
 * manipulating the underlying command representation.
 *
 * ---------------------------------------------------------------------
 * 🔷 COMMAND MODES
 * ---------------------------------------------------------------------
 *
 * Commands support two modes:
 *
 * - `'static'` — permits explicitly registered subcommands and can form
 *   hierarchical command structures.
 *
 * - `'dynamic'` — cannot contain registered subcommands. The CLI parser
 *   collects ordinary tokens following a dynamic command as loose arguments.
 *
 * The mode is selected when the command is created and cannot be changed
 * afterward.
 *
 * Consumers select the mode through the factory's `isDynamic` option:
 *
 * ```ts
 * const staticCommand = cli.createCommand('build');
 *
 * const dynamicCommand = cli.createCommand('execute', {
 *     isDynamic: true
 * });
 * ```
 *
 * The generic parameter `T` preserves the command mode in the internal
 * TypeScript representation.
 *
 * ---------------------------------------------------------------------
 * 🔷 FLUENT CONFIGURATION
 * ---------------------------------------------------------------------
 *
 * Configuration methods return the current command instance, allowing
 * multiple operations to be chained.
 *
 * For example:
 *
 * ```ts
 * const build = cli.createCommand('build')
 *     .description('Build the project')
 *     .aliases(['b', 'compile'])
 *     .option({
 *         name: 'watch',
 *         dataType: 'boolean'
 *     })
 *     .action(async (ctx) => {
 *         // Build implementation
 *     });
 * ```
 *
 * The configuration methods are:
 *
 * - {@link description} — sets or clears the command description.
 * - {@link aliases} — replaces the command's aliases.
 * - {@link option} — registers one or more command-line options.
 *
 * ---------------------------------------------------------------------
 * 🔷 COMMAND COMPOSITION
 * ---------------------------------------------------------------------
 *
 * Static commands can contain other commands, allowing developers to
 * organize related functionality into hierarchical namespaces.
 *
 * {@link command} attaches another command as a subcommand.
 *
 * {@link proxy} attaches a {@link ZexiCLIProxy}, allowing an existing CLI
 * application to be incorporated through the proxy integration mechanism.
 *
 * These operations serve different purposes:
 *
 * - **Command composition** attaches an individual command to the current
 *   command hierarchy.
 *
 * - **Application integration** incorporates another CLI application
 *   through a proxy.
 *
 * A {@link ZexiApp} cannot be attached directly through {@link command}.
 * Applications must be incorporated through {@link proxy} instead.
 *
 * Dynamic commands cannot contain registered subcommands or proxies.
 *
 * ---------------------------------------------------------------------
 * 🔷 EXECUTION HANDLERS
 * ---------------------------------------------------------------------
 *
 * Commands support three handler-registration methods:
 *
 * - {@link onSeen} — registers a handler that executes whenever the command
 *   is encountered during command resolution.
 *
 * - {@link middleware} — registers middleware that participates in the
 *   command's execution pipeline.
 *
 * - {@link action} — registers the command's executable action.
 *
 * Middleware functions execute sequentially before the action. They may
 * terminate the execution pipeline, preventing subsequent middleware and
 * the action from executing.
 *
 * The {@link use} method is an alias for {@link middleware}.
 *
 * Handler execution, ordering, and error propagation are managed by the
 * CLI execution infrastructure.
 *
 * ---------------------------------------------------------------------
 * 🔷 COMMAND LIFECYCLE
 * ---------------------------------------------------------------------
 *
 * A command begins in a configurable state and is finalized by the CLI
 * infrastructure as part of its registration lifecycle.
 *
 * Finalization prevents subsequent configuration changes through controller
 * methods that enforce the finalized-state restriction.
 *
 * The consumer-facing instance API does not expose methods for manually
 * finalizing a command or inspecting its finalization state.
 *
 * Internal static methods provide authorized access to the underlying
 * command and support lifecycle management. They are implementation
 * details, not part of the consumer-facing API.
 *
 * ---------------------------------------------------------------------
 * 🔷 INTERNAL ARCHITECTURE
 * ---------------------------------------------------------------------
 *
 * Each instance owns a private {@link ZexiCommandController}, which wraps
 * the underlying {@link CLICommand}.
 *
 * ```text
 * ZexiCLICommand
 *      │
 *      ▼
 * ZexiCommandController
 *      │
 *      ▼
 * CLICommand
 * ```
 *
 * The underlying command is not exposed through the public instance API.
 * Internal access is restricted through authorized infrastructure methods
 * using {@link ZexiCommandSymbol}.
 *
 * ---------------------------------------------------------------------
 * 🔷 IMPLEMENTATION NOTES
 * ---------------------------------------------------------------------
 *
 * - Consumers should create commands through `cli.createCommand()`.
 * - The default command mode is static.
 * - The factory's `{ isDynamic: true }` option selects dynamic mode.
 * - The command mode is fixed at construction.
 * - Every instance owns exactly one controller and one underlying command.
 * - Configuration methods delegate to the controller.
 * - Fluent configuration methods return the same command instance.
 * - Only static commands can contain registered subcommands or proxies.
 * - CLI applications must be incorporated through proxies rather than
 *   attached directly as commands.
 * - Proxy instances must be instances of {@link ZexiCLIProxy}.
 * - `use()` and `middleware()` register middleware identically.
 * - Internal static methods provide authorized access to command state and
 *   are reserved for CLI infrastructure.
 *
 * @template T - The internal command mode (`'static' | 'dynamic'`).
 *
 * @since 1.0.0
 */
export class ZexiCLICommand<T extends CommandMode = CommandMode> {
    readonly #_controller: ZexiCommandController<T>;

    /**
     * Creates a new command instance.
     *
     * Initializes an underlying {@link CLICommand} and wraps it in a
     * {@link ZexiCommandController}, which manages its configuration and
     * lifecycle.
     *
     * This constructor is used by the public CLI factory. Consumers should
     * create commands through `cli.createCommand()` instead:
     *
     * ```ts
     * const build = cli.createCommand('build');
     *
     * const checkout = cli.createCommand('checkout', {
     *     isDynamic: true
     * });
     * ```
     *
     * The factory selects the internal mode based on its `isDynamic` option:
     *
     * - omitted or `false` — static mode
     * - `true` — dynamic mode
     *
     * @param {string} name
     * The command's name. Used to identify the command within its parent
     * namespace and when resolving command-line input.
     *
     * @param {T} mode
     * The internal command mode:
     * - `'static'` — permits registered subcommands.
     * - `'dynamic'` — does not permit registered subcommands.
     *
     * @internal
     * @since 1.0.0
     */
    constructor(name: string, mode: T) {
        const cmd = new CLICommand(name, mode);
        this.#_controller = new ZexiCommandController(cmd);
    }

    /**
     * Gets the command's name.
     *
     * Returns the name of the underlying command without exposing its
     * internal representation.
     *
     * @returns {string}
     * The command's registered name.
     *
     * @since 1.0.0
     */
    get name(): string {
        return this.#_controller.cmd.name;
    }

    /**
     * Sets or clears the command's description.
     *
     * The description is used by the CLI help generator when presenting
     * the command to users.
     *
     * Passing `undefined` or `null` clears the existing description.
     *
     * This method cannot modify a finalized command.
     *
     * @param {string | null} [description]
     * The description to assign, or `null` / `undefined` to clear it.
     *
     * @returns {this}
     * The current command instance, allowing fluent configuration.
     *
     * @throws {Error}
     * If the command has already been finalized or the description violates
     * the underlying command's validation rules.
     *
     * @since 1.0.0
     */
    description(description?: string | null): this {
        this.#_controller.setDescription(description);
        return this;
    }

    /**
     * Sets the command's aliases.
     *
     * Aliases provide alternative names through which the command can be
     * identified during command resolution.
     *
     * A single alias or an array of aliases may be supplied. The supplied
     * aliases replace the command's existing aliases rather than being
     * appended to them.
     *
     * Passing an empty array clears all existing aliases.
     *
     * Alias validation and normalization are delegated to the underlying
     * command.
     *
     * This method cannot modify a finalized command.
     *
     * @param {string | string[]} aliases
     * A single alias or an array of aliases to assign to the command.
     *
     * @returns {this}
     * The current command instance, allowing fluent configuration.
     *
     * @throws {Error}
     * If the command has already been finalized or an alias violates the
     * underlying command's validation rules.
     *
     * @since 1.0.0
     */
    aliases(aliases: string | string[]): this {
        this.#_controller.setAliases(aliases);
        return this;
    }

    /**
     * Registers one or more command-line options.
     *
     * Options define the named arguments accepted by the command and are
     * made available through its command context during execution.
     *
     * Both a single option definition and an array of definitions are
     * accepted. Each definition is validated and converted into an internal
     * option instance before registration.
     *
     * Option definitions may specify properties such as:
     *
     * - name and abbreviation
     * - data type
     * - description
     * - required or optional status
     * - default value
     *
     * Existing option names and abbreviations cannot be registered again.
     *
     * This method cannot modify a finalized command.
     *
     * @template K
     * The option data type, used to preserve type information across the
     * supplied option definitions.
     *
     * @param {CLIOptionParams<K> | CLIOptionParams<K>[]} options
     * A single option definition or an array of option definitions.
     *
     * @returns {this}
     * The current command instance, allowing fluent configuration.
     *
     * @throws {Error}
     * If the command has already been finalized, an option definition is
     * invalid, or an existing option has a conflicting name or abbreviation.
     *
     * @since 1.0.0
     */
    option<K extends OptionDataType>(
        options: CLIOptionParams<K> | CLIOptionParams<K>[]
    ): this {
        this.#_controller.addOptions(options);
        return this;
    }

    /**
     * Attaches another command as a subcommand.
     *
     * Adds the supplied {@link ZexiCLICommand} to the current command's
     * subcommand hierarchy.
     *
     * This operation is only supported by static commands. Attempting to
     * attach a subcommand to a dynamic command results in an error.
     *
     * The supplied command becomes part of the current command tree and is
     * resolved relative to this command's namespace.
     *
     * CLI applications ({@link ZexiApp}) cannot be attached directly as
     * subcommands. Applications must be incorporated through {@link proxy}
     * instead.
     *
     * Ownership, command reuse restrictions, and other command-tree
     * invariants are enforced by the underlying command manager.
     *
     * @param {ZexiCLICommand} command
     * The command to attach as a subcommand.
     *
     * @returns {this}
     * The current command instance, allowing fluent configuration.
     *
     * @throws {TypeError}
     * If a {@link ZexiApp} is supplied instead of a command.
     *
     * @throws {Error}
     * If the current command is dynamic, has already been finalized, or the
     * supplied command cannot be attached because of command-tree
     * restrictions.
     *
     * @since 1.0.0
     */
    command(command: ZexiCLICommand): this {
        if (command instanceof ZexiApp) {
            throw new TypeError([
                `A Zexi CLI app "${command.name}" was passed as a command to "${this.name}".`,
                `${' '.repeat(10)}Zexi CLI apps cannot be used as commands. If you want to extend your app with "${command.name}"`,
                `${' '.repeat(10)}use the \`proxy(app)\` method instead.`
            ].join('\n'));
        }

        this.#_controller.addCommands(command);
        return this;
    }

    /**
     * Attaches a CLI proxy to this command.
     *
     * Incorporates an existing CLI application or delegated command
     * structure into the current command's namespace through a
     * {@link ZexiCLIProxy}.
     *
     * Proxies allow an application to extend or delegate to another CLI
     * application without manually recreating its command definitions.
     *
     * Consumers should create proxies through the public `cli.createProxy()`
     * factory:
     *
     * ```ts
     * const proxy = cli.createProxy(existingApp);
     * root.proxy(proxy);
     * ```
     *
     * This operation is only supported by static commands.
     *
     * @param {ZexiCLIProxy} proxy
     * The proxy to attach to the current command.
     *
     * @returns {this}
     * The current command instance, allowing fluent configuration.
     *
     * @throws {TypeError}
     * If the supplied value is not an instance of {@link ZexiCLIProxy}.
     *
     * @throws {Error}
     * If the current command is dynamic, has already been finalized, or the
     * proxy cannot be attached because of command-tree restrictions.
     *
     * @since 1.0.0
     */
    proxy(proxy: ZexiCLIProxy): this {
        if (!(proxy instanceof ZexiCLIProxy)) {
            throw new TypeError(`Expected proxy to be an instance of "ZexiCLIProxy", but got ${typeof proxy}`);
        }

        this.#_controller.addCommands(proxy);
        return this;
    }

    /**
     * Registers a command-seen handler.
     *
     * The handler executes whenever this command is encountered during
     * command resolution, regardless of whether it becomes the final
     * executable command.
     *
     * This makes `onSeen` suitable for operations that must occur when a
     * command appears anywhere in the resolved command path.
     *
     * Common use cases include:
     *
     * - logging command traversal
     * - handling global or inherited options
     * - collecting execution metadata
     * - performing side effects associated with command resolution
     *
     * The handler receives a command context scoped to this command.
     *
     * Handler execution and ordering are managed by the CLI runner.
     *
     * @param {CLICommandHandler} handler
     * The handler to execute whenever this command is encountered.
     *
     * @returns {this}
     * The current command instance, allowing fluent configuration.
     *
     * @since 1.0.0
     */
    onSeen(handler: CLICommandHandler): this {
        this.#_controller.onSeen(handler);
        return this;
    }

    /**
     * Registers a middleware function.
     *
     * This is an alias for {@link middleware}.
     *
     * The supplied function is registered in the command's middleware chain
     * and participates in the command's execution pipeline.
     *
     * Middleware functions execute sequentially before the command's action
     * or delegation and may terminate execution through their termination
     * function.
     *
     * @param {CLICommandMiddlewareHandler} fn
     * The middleware function to register.
     *
     * @returns {this}
     * The current command instance, allowing fluent configuration.
     *
     * @since 1.0.0
     */
    use(fn: CLICommandMiddlewareHandler): this {
        return this.middleware(fn);
    }

    /**
     * Registers a middleware function.
     *
     * Middleware functions execute sequentially as part of the command's
     * execution pipeline, before its executable action or delegation.
     *
     * Each middleware receives:
     *
     * - the command's command context
     * - a termination function through which it can stop further execution
     *   and provide a termination result
     *
     * Middleware is commonly used for:
     *
     * - input validation
     * - authorization and permission checks
     * - preprocessing and normalization
     * - preparing execution context
     * - enforcing command-specific requirements
     *
     * By default, execution proceeds to the next middleware after the current
     * middleware completes.
     *
     * Calling the termination function stops the middleware chain and
     * prevents the command's action from executing.
     *
     * Middleware registration order determines execution order.
     *
     * @param {CLICommandMiddlewareHandler} fn
     * The middleware function to register.
     *
     * @returns {this}
     * The current command instance, allowing fluent configuration.
     *
     * @since 1.0.0
     */
    middleware(fn: CLICommandMiddlewareHandler): this {
        this.#_controller.use(fn);
        return this;
    }

    /**
     * Registers the command's executable action.
     *
     * The action represents the primary operation performed when this
     * command is selected for execution.
     *
     * It runs after all registered middleware functions have completed
     * successfully without terminating the execution pipeline.
     *
     * The action receives the command's command context, which provides
     * access to the resolved command information and parsed execution data.
     *
     * A command can have at most one action.
     *
     * Delegation commands cannot register an action. This restriction is
     * enforced by the underlying command implementation.
     *
     * @param {CLICommandHandler} handler
     * The executable action handler to register.
     *
     * @returns {this}
     * The current command instance, allowing fluent configuration.
     *
     * @throws {Error}
     * If an action is already registered or the command is a delegation
     * command.
     *
     * @since 1.0.0
     */
    action(handler: CLICommandHandler): this {
        this.#_controller.onAction(handler);
        return this;
    }

    /**
     * Retrieves the underlying command through authorized access.
     *
     * Internal infrastructure method that provides access to the
     * {@link CLICommand} instance wrapped by a {@link ZexiCLICommand}.
     *
     * Access is controlled through {@link ZexiCommandSymbol}. If the
     * supplied authorization token matches the required symbol, the
     * underlying command is returned.
     *
     * Otherwise, `null` is returned.
     *
     * This method is reserved for internal CLI command-management
     * operations and is not part of the consumer-facing API.
     *
     * @template T
     * The command mode (`'static' | 'dynamic'`).
     *
     * @param {ZexiCLICommand<T>} cmd
     * The command whose underlying implementation is requested.
     *
     * @param {symbol} [via]
     * The authorization token. Must be {@link ZexiCommandSymbol} to grant
     * access.
     *
     * @returns {CLICommand<T> | null}
     * The underlying command when authorized; otherwise, `null`.
     *
     * @internal
     * @since 1.0.0
     */
    static accessCMD<T extends CommandMode>(cmd: ZexiCLICommand<T>, via?: symbol): CLICommand<T> | null {
        if (cmd.#_controller.auth(via)) {
            return cmd.#_controller.cmd;
        }

        return null;
    }

    /**
     * Finalizes a command.
     *
     * Internal lifecycle method that marks the supplied command as finalized,
     * indicating that its registration and configuration lifecycle has
     * reached completion.
     *
     * Finalization prevents subsequent configuration changes through
     * controller methods that enforce the finalized-state restriction.
     *
     * This operation is restricted to authorized CLI infrastructure.
     *
     * If the command has already been finalized, an error is thrown before
     * authorization is evaluated.
     *
     * If the supplied authorization token is valid, the underlying
     * controller is finalized.
     *
     * If authorization fails, the method performs no operation.
     *
     * This method is not part of the consumer-facing API.
     *
     * @param {ZexiCLICommand} cmd
     * The command to finalize.
     *
     * @param {symbol} [via]
     * The authorization token. Must be {@link ZexiCommandSymbol} to perform
     * finalization.
     *
     * @throws {Error}
     * If the command has already been finalized.
     *
     * @internal
     * @since 1.0.0
     */
    static finalize(cmd: ZexiCLICommand, via?: symbol) {
        if (cmd.#_controller.finalized) {
            throw new Error(`Command "${cmd.name}" has already been finalized`);
        }

        if (cmd.#_controller.auth(via)) {
            cmd.#_controller.finalized = true;
        }
    }

    /**
     * Checks whether a command has been finalized.
     *
     * Internal lifecycle method that reads the finalized state maintained by
     * the command's controller.
     *
     * Allows CLI infrastructure to inspect the command's lifecycle without
     * exposing its controller or underlying command instance.
     *
     * This method is not part of the consumer-facing API.
     *
     * @param {ZexiCLICommand} cmd
     * The command whose finalized state is being checked.
     *
     * @returns {boolean}
     * `true` if the command has been finalized; otherwise, `false`.
     *
     * @internal
     * @since 1.0.0
     */
    static isFinalized(cmd: ZexiCLICommand): boolean {
        return cmd.#_controller.finalized;
    }
}