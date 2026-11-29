import AppRunner from "../runner/app.runner";
import { ZexiCLICommand } from "../commands";
import { normalizeName } from "../../utils/utils";
import { ZexiCommandSymbol } from "../keys";
import type { ZexiCLI } from "../../../zexi.cli";
import type { CLIAppHandler } from "../commands/core/types";

/**
 * Represents the root application of a Zexi command-line interface.
 *
 * A Zexi application is the top-level command container from which the
 * CLI command hierarchy is constructed and executed.
 *
 * It extends {@link ZexiCLICommand} in static mode, providing the
 * application-level interface for configuring and executing a CLI.
 *
 * ---------------------------------------------------------------------
 * 🔷 RESPONSIBILITIES
 * ---------------------------------------------------------------------
 *
 * The application serves as the root of the command hierarchy and allows
 * consumers to:
 *
 * - define the application name and description
 * - register global options
 * - register subcommands
 * - register middleware
 * - register application-level handlers
 * - define a root command action
 * - execute the application
 *
 * Application configuration and command composition are inherited from
 * {@link ZexiCLICommand}. This class adds application-specific execution
 * and handler registration behavior.
 *
 * ---------------------------------------------------------------------
 * 🔷 PUBLIC ACCESS
 * ---------------------------------------------------------------------
 *
 * Applications are created through the public CLI factory exposed by
 * the package's default `zexi` export.
 *
 * The factory returns a new {@link ZexiApp} instance for each call.
 * Consumers should use this factory rather than constructing the
 * application class directly.
 *
 * ---------------------------------------------------------------------
 * 🔷 USAGE
 * ---------------------------------------------------------------------
 *
 * ## Create an application
 *
 * ```ts
 * import zexi from '@nasriya/zexi';
 *
 * const app = zexi.cli.createApp(
 *     'my-cli',
 *     'My command line application'
 * );
 * ```
 *
 * Alternatively, the factory is available through its named export:
 *
 * ```ts
 * import { cli } from '@nasriya/zexi';
 *
 * const app = cli.createApp('my-cli');
 * ```
 *
 * ## Register an application handler
 *
 * The application handler runs when the root application command is
 * encountered during command resolution, including when a nested
 * subcommand is executed.
 *
 * ```ts
 * app.onRun(() => {
 *     zexi.terminal.info('Starting application...');
 * });
 * ```
 *
 * ## Register commands
 *
 * Commands can be created through the same public factory and attached
 * to the application:
 *
 * ```ts
 * const build = zexi.cli.createCommand('build')
 *     .action(() => {
 *         zexi.terminal.info('Building project...');
 *     });
 *
 * app.command(build);
 * ```
 *
 * ## Run the application
 *
 * ```ts
 * const result = await app.run();
 * ```
 *
 * The returned value is the result produced by the command or action
 * that was executed.
 *
 * ---------------------------------------------------------------------
 * 🔷 EXECUTION
 * ---------------------------------------------------------------------
 *
 * Calling {@link run} creates an {@link AppRunner} for the root command
 * and executes the CLI using the current process arguments.
 *
 * The application runner coordinates the execution pipeline, including:
 *
 * - command resolution
 * - middleware execution
 * - option parsing and validation
 * - command handler execution
 * - command action execution
 *
 * These operations are delegated to the application runner rather than
 * implemented directly by this class.
 *
 * @since 1.0.0
 */
export class ZexiApp extends ZexiCLICommand<'static'> {
    /**
     * Creates the root application command.
     *
     * Initializes the application using the supplied configuration.
     * The application name is normalized before being assigned to the
     * root command.
     *
     * The constructor applies the following defaults:
     *
     * - Name: `Zexi`, when `configs.name` is falsy.
     * - Description: `A command line tool built with Zexi`, when
     *   `configs.description` is falsy.
     *
     * This constructor is invoked by the public
     * {@link ZexiCLI.createApp} factory method. Consumers should create
     * applications through `zexi.cli.createApp()` rather than
     * constructing this class directly.
     *
     * ---------------------------------------------------------------------
     * 🔷 CONFIGURATION
     * ---------------------------------------------------------------------
     *
     * The constructor accepts an object containing:
     *
     * - `name`: The application name.
     * - `description`: An optional application description.
     *
     * The supplied name is passed through {@link normalizeName} before
     * being assigned to the underlying static command.
     *
     * The description is assigned through the inherited
     * {@link ZexiCLICommand.description} configuration method.
     *
     * @param {object} configs - Application configuration.
     * @param {string} configs.name - Name of the CLI application.
     * @param {string} [configs.description] - Description displayed for
     * the application.
     *
     * @throws {TypeError} If the application name is not a valid string
     * according to the normalization utility.
     * @throws {RangeError} If the normalized application name is invalid.
     *
     * @example
     * ```ts
     * import zexi from '@nasriya/zexi';
     *
     * const app = zexi.cli.createApp(
     *     'my-cli',
     *     'My command line application'
     * );
     * ```
     *
     * @example
     * ```ts
     * import zexi from '@nasriya/zexi';
     *
     * const app = zexi.cli.createApp('my-cli');
     * ```
     *
     * @since 1.0.0
     */
    constructor(configs: {
        name: string,
        description?: string,
    }) {
        const name = normalizeName(configs.name || 'Zexi');
        super(name, 'static');
        super.description(configs.description || 'A command line tool built with Zexi');
    }

    /**
     * Executes the Zexi application.
     *
     * Starts application execution using the current process arguments.
     *
     * The method retrieves the internal root command associated with
     * this application, creates an {@link AppRunner}, and delegates
     * execution to that runner.
     *
     * ---------------------------------------------------------------------
     * 🔷 EXECUTION FLOW
     * ---------------------------------------------------------------------
     *
     * 1. Retrieves the internal command representation associated with
     *    this application.
     * 2. Creates an application runner using the root command.
     * 3. Invokes the runner's execution method.
     * 4. Returns the promise produced by the runner.
     *
     * Command resolution, option parsing, middleware execution,
     * application and command handlers, and the selected command action
     * are handled by the application runner.
     *
     * ---------------------------------------------------------------------
     * 🔷 RETURN VALUE
     * ---------------------------------------------------------------------
     *
     * The returned promise resolves to the value produced by the
     * executed command or action.
     *
     * If execution completes without producing a value, the result
     * may be `undefined`.
     *
     * ---------------------------------------------------------------------
     * 🔷 ERROR HANDLING
     * ---------------------------------------------------------------------
     *
     * This method does not catch or transform errors from the application
     * runner. Errors produced during execution are propagated through
     * the returned promise.
     *
     * @returns {Promise<unknown>} A promise resolving to the result
     * returned by the executed command or action.
     *
     * @throws {Error} If command execution fails.
     * @throws {Error} If command parsing or validation fails.
     *
     * @example
     * ```ts
     * import zexi from '@nasriya/zexi';
     *
     * const app = zexi.cli.createApp('my-cli');
     *
     * app.action(() => {
     *     return {
     *         success: true
     *     };
     * });
     *
     * const result = await app.run();
     *
     * console.log(result);
     * ```
     *
     * @since 1.0.0
     */
    run(): Promise<unknown> {
        const rootCMD = ZexiCLICommand.accessCMD(this, ZexiCommandSymbol)!;
        const runner = new AppRunner(rootCMD);
        return runner.run();
    }

    /**
     * Registers an application-level handler.
     *
     * The handler runs when the root application command is encountered
     * during command resolution.
     *
     * It runs for every invocation of the application, including
     * invocations that execute a nested subcommand.
     *
     * ---------------------------------------------------------------------
     * 🔷 PURPOSE
     * ---------------------------------------------------------------------
     *
     * This handler is intended for application-level behavior that
     * should run whenever the application is invoked, regardless of
     * which command is ultimately selected.
     *
     * Typical use cases include:
     *
     * - startup logging
     * - loading application configuration
     * - initializing shared resources
     * - enabling application-wide behavior
     *
     * ---------------------------------------------------------------------
     * 🔷 RELATION TO THE ROOT ACTION
     * ---------------------------------------------------------------------
     *
     * The application handler does not replace the root command action.
     *
     * The two serve different purposes:
     *
     * - `onRun()` registers a handler associated with encountering the
     *   root application command during command resolution.
     * - `action()` registers the action associated with executing the
     *   root command itself.
     *
     * Use the inherited {@link ZexiCLICommand.action} method to define
     * the root application action.
     *
     * ---------------------------------------------------------------------
     * 🔷 HANDLER EXECUTION
     * ---------------------------------------------------------------------
     *
     * The supplied handler is registered with the root command's
     * application handler manager.
     *
     * This method does not execute the handler immediately. Its
     * execution is managed by the application runner.
     *
     * @param {CLIAppHandler} handler - Handler to execute when the
     * application root command is encountered.
     *
     * @returns {this} The current application instance, allowing
     * method chaining.
     *
     * @throws {Error} If the application has been finalized.
     * @throws {TypeError} If the supplied handler is not a function.
     *
     * @example
     * ```ts
     * import zexi from '@nasriya/zexi';
     *
     * const app = zexi.cli.createApp('my-cli');
     *
     * app.onRun(() => {
     *     zexi.terminal.info('Starting application...');
     * });
     * ```
     *
     * @example
     * ```ts
     * const app = zexi.cli.createApp('my-cli');
     *
     * app
     *     .onRun(() => {
     *         initializeConfig();
     *     })
     *     .command(buildCommand)
     *     .command(deployCommand);
     * ```
     *
     * @since 1.0.0
     */
    onRun(handler: CLIAppHandler): this {
        const root = ZexiCLICommand.accessCMD(this, ZexiCommandSymbol)!;
        root.set.handler.onRun(handler);
        return this;
    }
}

export default ZexiApp;