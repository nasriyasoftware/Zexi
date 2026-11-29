
import ZexiApp from "./kernal/assets/app/app";
import { ZexiCLICommand, ZexiCLIProxy } from "./kernal/assets/commands";
import type { CLIProxyType } from "./kernal/assets/commands";

/**
 * Zexi CLI Factory
 * ----------------
 *
 * Provides the public API for creating and composing Zexi CLI applications,
 * commands, and application proxies.
 *
 * The `ZexiCLI` class is instantiated once and exposed through the package's
 * public `cli` export. Consumers use this instance to construct the objects
 * required to define their CLI application.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * `ZexiCLI` is the central factory for the CLI subsystem.
 *
 * It provides three creation methods:
 *
 * - {@link createApp} — creates a root CLI application.
 * - {@link createCommand} — creates a static or dynamic command.
 * - {@link createProxy} — creates a proxy for incorporating another CLI
 *   application into a command hierarchy.
 *
 * The factory centralizes object creation and provides a consistent public
 * entry point for the CLI API.
 *
 * It does not manage the lifecycle of individual applications, retain
 * application-specific configuration, parse command-line input, or execute
 * commands. Those responsibilities belong to the objects it creates and
 * the CLI infrastructure.
 *
 * ---------------------------------------------------------------------
 * 🔷 PUBLIC ACCESS
 * ---------------------------------------------------------------------
 *
 * The factory instance is exported through the package's public API.
 *
 * Consumers can access it through either supported import style.
 *
 * **Named import:**
 *
 * ```ts
 * import { cli } from '@nasriya/zexi';
 *
 * const app = cli.createApp('my-cli');
 * ```
 *
 * **Default import:**
 *
 * ```ts
 * import zexi from '@nasriya/zexi';
 *
 * const app = zexi.cli.createApp('my-cli');
 * ```
 *
 * Both approaches reference the same process-wide factory instance.
 *
 * ---------------------------------------------------------------------
 * 🔷 APPLICATION CREATION
 * ---------------------------------------------------------------------
 *
 * {@link createApp} creates a new {@link ZexiApp} instance.
 *
 * An application represents the root of a CLI command hierarchy and
 * provides the application-level interface for:
 *
 * - registering top-level commands
 * - configuring application metadata
 * - parsing command-line input
 * - resolving commands
 * - executing the selected command
 *
 * Example:
 *
 * ```ts
 * import { cli } from '@nasriya/zexi';
 *
 * const app = cli.createApp(
 *     'my-cli',
 *     'My awesome CLI tool'
 * );
 * ```
 *
 * Each invocation creates a new application instance.
 *
 * The factory does not retain or reuse previously created applications.
 *
 * ---------------------------------------------------------------------
 * 🔷 COMMAND CREATION
 * ---------------------------------------------------------------------
 *
 * {@link createCommand} creates a new {@link ZexiCLICommand}.
 *
 * Commands are created in one of two modes:
 *
 * - **Static** — the default mode. Allows the command to contain registered
 *   subcommands and proxies.
 *
 * - **Dynamic** — selected by passing `{ isDynamic: true }`. Does not allow
 *   registered subcommands or proxies and treats remaining ordinary CLI
 *   tokens as loose arguments.
 *
 * Static command:
 *
 * ```ts
 * const build = cli.createCommand('build');
 * ```
 *
 * Dynamic command:
 *
 * ```ts
 * const execute = cli.createCommand('execute', {
 *     isDynamic: true
 * });
 * ```
 *
 * The `isDynamic` option is optional and defaults to `false`.
 *
 * The factory translates the option into the internal command mode:
 *
 * - `false` or omitted → `'static'`
 * - `true` → `'dynamic'`
 *
 * The resulting command exposes its own configuration API, including
 * descriptions, aliases, options, subcommands, middleware, and actions.
 *
 * ---------------------------------------------------------------------
 * 🔷 PROXY CREATION
 * ---------------------------------------------------------------------
 *
 * {@link createProxy} creates a new {@link ZexiCLIProxy} associated with
 * an existing {@link ZexiApp}.
 *
 * Proxies allow an application to incorporate another CLI application's
 * command structure through the proxy integration mechanism.
 *
 * Two proxy types are supported through {@link CLIProxyType}:
 *
 * - `'delegator'` — selects the delegator integration behavior.
 * - `'dispatcher'` — selects the dispatcher integration behavior.
 *
 * If the type is omitted, `'delegator'` is used.
 *
 * Example:
 *
 * ```ts
 * const existingApp = cli.createApp('existing-cli');
 *
 * const proxy = cli.createProxy(existingApp);
 * ```
 *
 * Creating a dispatcher proxy:
 *
 * ```ts
 * const proxy = cli.createProxy(existingApp, 'dispatcher');
 * ```
 *
 * The resulting proxy can be attached to a static command:
 *
 * ```ts
 * const tools = cli.createCommand('tools');
 *
 * tools.proxy(proxy);
 * ```
 *
 * Proxy creation does not itself attach the proxy to a command or execute
 * the proxied application. Those operations are handled by the command
 * composition and execution infrastructure.
 *
 * ---------------------------------------------------------------------
 * 🔷 COMPLETE EXAMPLE
 * ---------------------------------------------------------------------
 *
 * The following example demonstrates creating an application, defining
 * commands, registering an action, and attaching the command to the
 * application:
 *
 * ```ts
 * import { cli } from '@nasriya/zexi';
 * import zexi from '@nasriya/zexi';
 *
 * const app = cli.createApp(
 *     'my-cli',
 *     'My awesome CLI tool'
 * );
 *
 * const serve = cli.createCommand('serve')
 *     .description('Start the server')
 *     .action(ctx => {
 *         zexi.terminal.info('Serving...');
 *     });
 *
 * app.command(serve).run();
 * ```
 *
 * A dynamic command can be created and registered in the same way:
 *
 * ```ts
 * const execute = cli.createCommand('execute', {
 *     isDynamic: true
 * })
 *     .description('Execute a dynamic target');
 *
 * app.command(execute);
 * ```
 *
 * Application proxies can also be incorporated:
 *
 * ```ts
 * const externalApp = cli.createApp(
 *     'external',
 *     'External CLI application'
 * );
 *
 * const externalProxy = cli.createProxy(
 *     externalApp,
 *     'dispatcher'
 * );
 *
 * const integrations = cli.createCommand('integrations');
 * integrations.proxy(externalProxy);
 *
 * app.command(integrations);
 * ```
 *
 * ---------------------------------------------------------------------
 * 🔷 FACTORY LIFECYCLE
 * ---------------------------------------------------------------------
 *
 * The package exports a single `ZexiCLI` instance.
 *
 * This instance is created when the module is evaluated and reused whenever
 * the package's `cli` export is accessed.
 *
 * The factory itself is stateless with respect to created applications,
 * commands, and proxies:
 *
 * - it does not retain created instances
 * - it does not maintain a registry of applications
 * - it does not share configuration between factory calls
 * - each creation call produces a new object
 *
 * The objects returned by the factory maintain their own state and
 * relationships.
 *
 * ---------------------------------------------------------------------
 * 🔷 IMPLEMENTATION NOTES
 * ---------------------------------------------------------------------
 *
 * - `createApp()` constructs a new {@link ZexiApp}.
 * - `createCommand()` constructs a new {@link ZexiCLICommand}.
 * - `createProxy()` constructs a new {@link ZexiCLIProxy}.
 * - Commands default to static mode.
 * - Dynamic mode is selected exclusively through `{ isDynamic: true }`.
 * - Proxies default to the `'delegator'` type.
 * - Application and command composition is performed by the returned
 *   objects, not by the factory.
 * - The factory contains no per-instance application or command state.
 *
 * @since 1.0.0
 */
export class ZexiCLI {
    /**
     * Creates a new CLI command.
     *
     * Constructs a {@link ZexiCLICommand} in either static or dynamic mode.
     *
     * By default, commands are created as static commands. Static commands
     * can contain registered subcommands and proxies.
     *
     * To create a dynamic command, set `isDynamic` to `true`. Dynamic
     * commands cannot contain registered subcommands or proxies and treat
     * remaining ordinary CLI tokens as loose arguments.
     *
     * The selected mode is fixed when the command is created.
     *
     * @param {string} name
     * The name of the command.
     *
     * @param {{ isDynamic: boolean }} [options]
     * Optional command creation settings.
     *
     * @param {boolean} [options.isDynamic=false]
     * Determines whether the command should be created in dynamic mode.
     *
     * - `true` — creates a dynamic command.
     * - `false` or omitted — creates a static command.
     *
     * @returns {ZexiCLICommand<'static' | 'dynamic'>}
     * A new command instance configured with the selected mode.
     *
     * @example
     * ```ts
     * import { cli } from '@nasriya/zexi';
     *
     * // Creates a static command.
     * const build = cli.createCommand('build');
     *
     * // Creates a dynamic command.
     * const execute = cli.createCommand('execute', { isDynamic: true });
     * ```
     *
     * @since 1.0.0
     */
    createCommand(name: string, options?: { isDynamic: boolean }): ZexiCLICommand {
        const mode = options?.isDynamic === true ? 'dynamic' : 'static';
        return new ZexiCLICommand(name, mode);
    }

    /**
     * Creates a proxy for an existing CLI application.
     *
     * Constructs a {@link ZexiCLIProxy} that associates the supplied
     * application with a proxy integration type.
     *
     * The resulting proxy can be attached to a static command through its
     * `proxy()` method.
     *
     * Two integration types are supported:
     *
     * - `'delegator'`
     * - `'dispatcher'`
     *
     * If no type is supplied, `'delegator'` is selected.
     *
     * This method only creates the proxy. It does not attach it to a command,
     * register the proxied application, or execute it.
     *
     * @param {ZexiApp} app
     * The CLI application to incorporate through the proxy.
     *
     * @param {CLIProxyType} [type='delegator']
     * The proxy integration type.
     *
     * @returns {ZexiCLIProxy}
     * A new proxy associated with the supplied application and type.
     *
     * @throws {TypeError}
     * If the supplied application is not an instance of {@link ZexiApp}.
     *
     * @throws {TypeError}
     * If the supplied proxy type is invalid.
     *
     * @example
     * ```ts
     * import { cli } from '@nasriya/zexi';
     *
     * const externalApp = cli.createApp('external');
     *
     * // Uses the default delegator type.
     * const delegator = cli.createProxy(externalApp);
     *
     * // Explicitly creates a dispatcher proxy.
     * const dispatcher = cli.createProxy(
     *     externalApp,
     *     'dispatcher'
     * );
     *
     * const integrations = cli.createCommand('integrations');
     * integrations.proxy(dispatcher);
     * ```
     *
     * @since 1.0.0
     */
    createProxy(app: ZexiApp, type?: CLIProxyType): ZexiCLIProxy {
        return new ZexiCLIProxy(app, type);
    }

    /**
     * Creates a new CLI application.
     *
     * Constructs a {@link ZexiApp} instance that serves as the root of a
     * CLI command hierarchy.
     *
     * The application is responsible for managing its own command
     * registration, parsing, resolution, and execution lifecycle.
     *
     * Each invocation creates a new application instance.
     *
     * @param {string} name
     * The name of the CLI application.
     *
     * @param {string} [description]
     * An optional description for the application, typically displayed
     * in help output.
     *
     * @returns {ZexiApp}
     * A newly created CLI application instance.
     *
     * @example
     * ```ts
     * import { cli } from '@nasriya/zexi';
     *
     * const app = cli.createApp(
     *     'nst',
     *     'Nasriya CLI tool'
     * );
     * ```
     *
     * @since 1.0.0
     */
    createApp(name: string, description?: string): ZexiApp {
        return new ZexiApp({ name, description });
    }
}

/**
 * The process-wide CLI factory instance.
 *
 * This instance is the implementation behind the package's public `cli`
 * export.
 *
 * Consumers should access it through:
 *
 * ```ts
 * import { cli } from '@nasriya/zexi';
 * ```
 *
 * Or:
 *
 * ```ts
 * import zexi from '@nasriya/zexi';
 *
 * zexi.cli;
 * ```
 *
 * The same factory instance is shared across both access patterns.
 *
 * It does not retain application-specific state; each factory method
 * constructs and returns a new object.
 *
 * @since 1.0.0
 */
const zexiCLI = new ZexiCLI();
export default zexiCLI;