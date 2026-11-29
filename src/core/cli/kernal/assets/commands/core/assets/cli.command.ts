import zexiTerminal from "../../../../../../terminal/zexi.terminal";
import CLIOptionManager from "../../../option/manager";
import CLICommandManager from "./cli.cmd.manager";
import { normalizeName } from "../../../../utils/utils";
import { compose } from "./cli.cmd.middleware.composer";
import { ZexiCommandSymbol } from "../../../keys";
import { CLIProxiation } from "../../proxy/proxiation";
import type { ZexiApp } from "../../../app/app";
import type { ZexiCLIProxy } from "../../proxy";
import type { ZexiCLICommand } from "../zexi.cli.cmd";
import type { CommandName } from "../../../../types/types";
import type { ZexiCommandController } from "../zexi.cmd.controller";
import type { CommandContext } from "../../../runner/context/cmd.context";
import type { CLIAppHandler, CLICommandHandler, CLICommandInternalHandlers, CLICommandMiddlewareHandler, CommandMode } from "../types";

/**
 * Whether Zexi is running in a development-style environment.
 *
 * Used to gate internal markers (command mode, proxy provenance) in
 * user-facing output. In production envs, all such markers are suppressed.
 */
const isDevEnv = (): boolean => {
    const env = process.env.ZEXI_ENV;
    return env === 'testing' || env === 'dev' || env === 'development';
};

/**
 * Core CLI Command
 * ---------------
 *
 * The underlying implementation of a Zexi CLI command node. Generic over
 * {@link CommandMode} (`'static' | 'dynamic'`), which gates whether the
 * command may contain subcommands.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * `CLICommand` is the internal command representation used by the Zexi CLI
 * engine. The public API surface ({@link ZexiCLICommand}) wraps instances of
 * this class through {@link ZexiCommandController}; application code never
 * touches `CLICommand` directly.
 *
 * The class is responsible for:
 *
 * - holding the command's identity (name, aliases, description, mode)
 * - owning the option set ({@link CLIOptionManager}) and, for static commands,
 *   the subcommand tree ({@link CLICommandManager})
 * - storing lifecycle handlers: `onRun` (root only), `onSeen`, `onAction`,
 *   and middleware chain
 * - carrying proxiation metadata ({@link CLIProxiation}) set when the command
 *   is the target of a {@link ZexiCLIProxy}
 * - executing the middleware → action pipeline via {@link execute}
 * - generating help text via {@link help}
 *
 * ---------------------------------------------------------------------
 * 🔷 MODE MODEL
 * ---------------------------------------------------------------------
 *
 * - `'static'` — may contain subcommands via {@link commands}. The
 *   {@link CLICommandManager} is instantiated in the constructor.
 *
 * - `'dynamic'` — cannot contain subcommands; {@link commands} returns
 *   `undefined`. Ordinary tokens after this command are collected as loose
 *   arguments by the parser.
 *
 * The mode is fixed at construction and exposed read-only via {@link mode}.
 *
 * ---------------------------------------------------------------------
 * 🔷 OWNERSHIP MODEL
 * ---------------------------------------------------------------------
 *
 * A command has at most one {@link owner}, set by {@link CLICommandManager.add}
 * when the command is attached as a child. The owner chain is walked by
 * {@link cmdChain} and {@link help} to produce the full path from root to
 * this command.
 *
 * The root application command ({@link ZexiApp}) has `owner === null` and is
 * the only command permitted to carry an `onRun` handler.
 *
 * ---------------------------------------------------------------------
 * 🔷 PROXIATION
 * ---------------------------------------------------------------------
 *
 * When a command is the target of a {@link ZexiCLIProxy}, the
 * {@link CLICommandManager.add} method sets {@link proxiation}.type to
 * `'delegator'` or `'dispatcher'` at attach time. The runner reads
 * {@link proxiation}.enabled and {@link proxiation}.type during traversal to
 * decide whether to fire the target app's `onRun` and how to resolve
 * subsequent command words.
 *
 * ---------------------------------------------------------------------
 * 🔷 HANDLER MODEL
 * ---------------------------------------------------------------------
 *
 * Four handler categories live on a command:
 *
 * - `onRun` — application-level startup; root-only (enforced by the setter).
 * - `onSeen` — fires whenever this command is encountered on the resolved
 *   path, regardless of whether it is the final executable target.
 * - `onAction` — the executable action; runs after middleware completes.
 * - `middlewares` — validation / preprocessing chain that runs before the
 *   action; may terminate the pipeline.
 *
 * Only one action runs per invocation. The runner queues `onSeen` and
 * (for delegators) `onRun` as tasks; `execute` is called once on the final
 * target.
 *
 * ---------------------------------------------------------------------
 * 🔷 EXECUTION PIPELINE
 * ---------------------------------------------------------------------
 *
 * {@link execute} is the entry point for the executable pipeline:
 *
 * 1. If the command has an action or middleware, {@link compose} builds a
 *    single runner that executes middleware sequentially, then the action if
 *    not terminated.
 *
 * 2. If the command has neither action nor middleware, the command's
 *    {@link help} text is printed and `undefined` is returned.
 *
 * Direct external calls to {@link execute} are blocked; the runner must
 * supply {@link ZexiCommandSymbol} via the `via` parameter.
 *
 * ---------------------------------------------------------------------
 * 🔷 HELP GENERATION
 * ---------------------------------------------------------------------
 *
 * ---------------------------------------------------------------------
 * 🔷 HELP GENERATION
 * ---------------------------------------------------------------------
 *
 * The {@link help} getter produces a multi-section text block: command path,
 * description, usage, aliases, options, and subcommands. It is used by the
 * runner when `--help` / `-h` is supplied and when a command with no action
 * is executed.
 *
 * Internal markers (command mode, proxy provenance) are suppressed in
 * production and appear only when `ZEXI_ENV` is `testing`, `dev`, or
 * `development`. Proxies themselves never appear in the output — only their
 * target commands, rendered indistinguishably from native subcommands via
 * {@link CLICommandManager.visibleChildren}.
 *
 * Empty descriptions are omitted entirely rather than rendered as fallback
 * text, so a subcommand without a description shows just its name (and
 * aliases), with no dangling dash.
 *
 * @since 1.0.0
 */
class CLICommand<M extends CommandMode> {
    /**
     * Subcommand manager, present only on static commands.
     *
     * Instantiated in the constructor when `mode === 'static'`. Holds both
     * regular child commands and attached {@link ZexiCLIProxy} envelopes.
     * Exposed via {@link commands} (typed as `undefined` for dynamic commands).
     *
     * @since 1.0.0
     */
    readonly #_commands?: CLICommandManager;

    /**
     * Option manager for this command's declared options.
     *
     * Always present regardless of mode. Holds the command's option
     * definitions (name, abbreviation, data type, default, required flag).
     * The built-in `--help` / `-h` option is injected by the runner during
     * option construction, not stored here.
     *
     * Exposed via {@link options}.
     *
     * @since 1.0.0
     */
    readonly #_options = new CLIOptionManager();

    /**
     * Set of alternative names for this command.
     *
     * Populated by {@link set.aliases}. Each alias is normalized and must
     * not equal the command's canonical name. Exposed as an array via
     * {@link aliases}.
     *
     * @since 1.0.0
     */
    readonly #_aliases = new Set<CommandName>();

    /**
     * The canonical, normalized name of this command.
     *
     * Produced by {@link normalizeName} from the constructor's `name`
     * argument. Used as the lookup key in the parent's
     * {@link CLICommandManager} and as the first segment of {@link cmdChain}
     * and {@link help} output.
     *
     * @since 1.0.0
     */
    readonly #_name: CommandName;

    /**
     * The command mode, fixed at construction.
     *
     * `'static'` or `'dynamic'`. Gates whether {@link commands} returns a
     * {@link CLICommandManager} or `undefined`.
     *
     * @since 1.0.0
     */
    readonly #_mode: M;

    /**
     * Proxiation metadata for this command.
     *
     * Set by {@link CLICommandManager.add} when this command is the target of
     * a {@link ZexiCLIProxy}. Before attachment, {@link CLIProxiation.enabled}
     * is `false` and {@link CLIProxiation.type} is `undefined`. After
     * attachment, `type` is `'delegator'` or `'dispatcher'` and `enabled`
     * is `true`.
     *
     * Exposed read-only via {@link proxiation}.
     *
     * @since 1.0.0
     */
    readonly #_proxiation = new CLIProxiation();

    /**
     * Human-readable description, or `undefined` if not set.
     *
     * Set by {@link set.description}. Trimmed at assignment; empty-after-trim
     * strings are rejected.
     *
     * In {@link help} output, the description line is rendered only when this
     * field is set — there is no fallback text. Likewise, child commands
     * without a description render as just their label in the `Subcommands:`
     * section, with no dangling dash.
     *
     * @since 1.0.0
     */
    #_description: string | undefined = undefined;

    /**
     * Parent command that owns this one as a subcommand.
     *
     * `null` for the root application command. Set once by {@link set.owner}
     * when the command is attached via {@link CLICommandManager.add};
     * subsequent attempts to set it throw.
     *
     * @since 1.0.0
     */
    #_owner: CLICommand<CommandMode> | null = null;

    /**
     * Lifecycle handlers registered on this command.
     *
     * - `onRun` — application startup; root-only.
     * - `onAction` — the executable action.
     * - `onSeen` — fires when this command appears on the resolved path.
     * - `middlewares` — preprocessing chain before the action.
     *
     * All four default to `undefined` / empty. Set via {@link set.handler}
     * and {@link use}.
     *
     * @since 1.0.0
     */
    #_handlers: CLICommandInternalHandlers = { onRun: undefined, onAction: undefined, onSeen: undefined, middlewares: [] }

    /**
     * Creates a CLI command with a normalized name and fixed mode.
     *
     * ---------------------------------------------------------------------
     * 🔷 NAME NORMALIZATION
     * ---------------------------------------------------------------------
     *
     * The supplied `name` is passed through {@link normalizeName} to produce
     * the canonical {@link name}. Non-string inputs throw.
     *
     * ---------------------------------------------------------------------
     * 🔷 MODE-GATED INITIALIZATION
     * ---------------------------------------------------------------------
     *
     * When `mode === 'static'`, a {@link CLICommandManager} is instantiated
     * and stored on {@link #_commands}. Dynamic commands skip this step, so
     * {@link commands} returns `undefined` for them.
     *
     * @param name The raw command name; normalized before storage.
     * @param mode The command mode, fixed for the instance's lifetime.
     * @throws {TypeError} If `name` is not a string.
     * @since 1.0.0
     */
    constructor(name: string, mode: M,) {
        if (typeof name !== 'string') {
            throw new TypeError(`Expected name to be a string, but got ${typeof name}`);
        }


        this.#_name = normalizeName(name) as CommandName;

        this.#_mode = mode;
        if (mode === 'static') {
            this.#_commands = new CLICommandManager(this as CLICommand<'static'>);
        }
    }

    /**
     * Adds a middleware handler to the command's preprocessing chain.
     *
     * Middlewares run sequentially before the action (if any), as composed by
     * {@link compose}. Each receives the command context and a `terminate`
     * function; calling `terminate` stops the pipeline.
     *
     * ---------------------------------------------------------------------
     * 🔷 DEDUPLICATION
     * ---------------------------------------------------------------------
     *
     * If the exact same function reference is already registered, the call is
     * a no-op. This prevents accidental double-registration of the same
     * middleware.
     *
     * @param handler The middleware handler to add.
     * @throws {TypeError} If `handler` is not a function.
     * @since 1.0.0
     */
    use(handler: CLICommandMiddlewareHandler) {
        if (typeof handler !== 'function') {
            throw new TypeError(`Expected handler to be a function, but got ${typeof handler}`);
        }

        if (this.#_handlers.middlewares.includes(handler)) { return; }
        this.#_handlers.middlewares.push(handler);
    }

    /**
     * Mutation API Surface
     * --------------------
     *
     * Grouped setters for owner, aliases, description, and lifecycle handlers.
     * Each setter validates its input and throws on misuse.
     *
     * ---------------------------------------------------------------------
     * 🔷 NO FINALIZATION GATE
     * ---------------------------------------------------------------------
     *
     * Commands are mutable for their entire lifetime: handlers, middleware,
     * aliases, and description can be set after the command is attached to a
     * parent tree. This supports registering commands incrementally from
     * multiple sites (plugins, lazy loaders, proxy targets) rather than
     * freezing the definition at first attachment.
     *
     * @since 1.0.0
     */
    readonly set = {
        /**
         * Set the Owner Command
         * ---------------------
         *
         * Records the parent command that contains this one as a subcommand.
         *
         * ---------------------------------------------------------------------
         * 🔷 ONE-TIME ASSIGNMENT
         * ---------------------------------------------------------------------
         *
         * Throws if an owner is already set. This prevents a command from
         * being re-parented after attachment.
         *
         * @param owner The parent command.
         * @throws {Error} If this command already has an owner.
         * @throws {TypeError} If `owner` is not a {@link CLICommand} instance.
         * @since 1.0.0
         */
        owner: (owner: CLICommand<CommandMode>) => {
            if (owner instanceof CLICommand) {
                if (this.#_owner) {
                    throw new Error(`The command "${this.name}" is already attached to "${this.#_owner.cmdChain}"`);
                }

                this.#_owner = owner;
            } else {
                throw new TypeError(`Expected owner to be a CLICommand, but got ${typeof owner}`);
            }
        },

        /**
         * Set the Command's Aliases
         * -------------------------
         *
         * Replaces the command's alias set with the supplied values (after
         * normalization).
         *
         * ---------------------------------------------------------------------
         * 🔷 NORMALIZATION
         * ---------------------------------------------------------------------
         *
         * Each alias is passed through {@link normalizeName}. Duplicate aliases
         * in the input are warned about (via {@link zexiTerminal.warn}) but do
         * not prevent assignment.
         *
         * ---------------------------------------------------------------------
         * 🔷 SELF-NAME GUARD
         * ---------------------------------------------------------------------
         *
         * An alias equal to the command's canonical name throws, since that
         * would create an ambiguous lookup.
         *
         * @param input The aliases to set.
         * @throws {Error} If any alias equals the command's name.
         * @since 1.0.0
         */
        aliases: (input: string[]) => {
            // Check for duplicates
            if (new Set(input).size !== input.length) {
                zexiTerminal.warn(`Command "${this.name}" has duplicate aliases, which will be ignored`);
            }

            // Normalize names
            const aliases = input.map(a => normalizeName<CommandName>(a));

            for (const alias of aliases) {
                if (alias === this.name) {
                    throw new Error(`The command ${this.name} cannot have an alias of the same name`);
                }
            }

            // Clear aliases
            this.#_aliases.clear();

            for (const alias of aliases) {
                this.#_aliases.add(alias);
            }
        },

        /**
         * Set the Command's Description
         * ----------------------------
         *
         * Stores a human-readable description for help output.
         *
         * ---------------------------------------------------------------------
         * 🔷 TRIMMING
         * ---------------------------------------------------------------------
         *
         * The description is trimmed before storage. An empty string after
         * trimming throws.
         *
         * ---------------------------------------------------------------------
         * 🔷 CLEARING
         * ---------------------------------------------------------------------
         *
         * Passing `undefined` clears the description (sets it to `undefined`).
         *
         * @param description The description to set, or `undefined` to clear.
         * @throws {TypeError} If `description` is not a string and not
         * `undefined`.
         * @throws {Error} If `description` is an empty string after trimming.
         * @since 1.0.0
         */
        description: (description: string | undefined) => {
            if (description === undefined) {
                this.#_description = undefined;
                return;
            }

            if (typeof description !== 'string') {
                throw new TypeError(`Expected description to be a string, but got ${typeof description}`);
            }

            description = description.trim();
            if (description.length === 0) {
                throw new Error(`Expected description to be a non-empty string, but it was empty`);
            }

            this.#_description = description;
        },

        /**
         * Lifecycle Handler Setters
         * -------------------------
         *
         * Grouped setters for `onAction`, `onSeen`, and `onRun`. Each
         * validates that the handler is a function before storing it.
         *
         * @since 1.0.0
         */
        handler: {
            /**
             * Set the Action Handler
             * ---------------------
             *
             * Stores the executable action for this command. The action runs
             * after all middleware completes without termination. Its return
             * value becomes the result of `app.run()`.
             *
             * @param handler The action handler to set.
             * @throws {TypeError} If `handler` is not a function.
             * @since 1.0.0
             */
            onAction: (handler: CLICommandHandler) => {
                if (typeof handler !== 'function') {
                    throw new TypeError(`Expected the "action" handler to be a function, but got ${typeof handler}`);
                }

                this.#_handlers.onAction = handler;
            },

            /**
             * Set the Seen Handler
             * --------------------
             *
             * Stores the `onSeen` handler, which fires whenever this command is
             * encountered on the resolved path — whether or not it is the
             * final executable target.
             *
             * @param handler The seen handler to set.
             * @throws {TypeError} If `handler` is not a function.
             * @since 1.0.0
             */
            onSeen: (handler: CLICommandHandler) => {
                if (typeof handler !== 'function') {
                    throw new TypeError(`Expected the "seen" handler to be a function, but got ${typeof handler}`);
                }

                this.#_handlers.onSeen = handler;
            },

            /**
             * Set the `onRun` Handler
             * -----------------------
             *
             * Stores the application-level `onRun` handler. Restricted to the
             * root command: a command with an owner, or a dynamic command,
             * cannot receive an `onRun`.
             *
             * @param handler The `onRun` handler to set.
             * @throws {Error} If this command is not the root (i.e., it has an
             * owner or is dynamic).
             * @throws {TypeError} If `handler` is not a function.
             * @since 1.0.0
             */
            onRun: (handler: CLIAppHandler) => {
                if (this.mode === 'static' && !this.owner) {
                    this.#_handlers.onRun = handler;
                } else {
                    throw new Error(`The "onRun" handler can only be set on the root command`);
                }
            }
        }
    }

    /**
     * Gets the proxiation metadata for this command.
     *
     * Read by the runner to detect delegator targets during traversal, and by
     * {@link cmdChain} in dev envs to render the `via:<type>` provenance
     * marker on each path node.
     *
     * Before attachment as a proxy target, {@link CLIProxiation.enabled} is
     * `false` and {@link CLIProxiation.type} is `undefined`. After
     * attachment, `type` is `'delegator'` or `'dispatcher'` and `enabled`
     * is `true`.
     *
     * @returns The proxiation instance.
     * @since 1.0.0
     */
    get proxiation(): CLIProxiation { return this.#_proxiation; }

    /**
     * Get the Resolved Path from Root to This Command
     * ------------------------------------------------
     *
     * Renders the chain of commands traversed from the root application down to
     * this command, joined by ` → `. Used as a developer diagnostic — the user
     * never sees this string.
     *
     * ---------------------------------------------------------------------
     * 🔷 PATH DIRECTION
     * ---------------------------------------------------------------------
     *
     * Walks the {@link owner} chain upward from `this`, then reverses to produce
     * root-to-here order. Does NOT descend into this command's subtree.
     *
     * ---------------------------------------------------------------------
     * 🔷 MARKER VISIBILITY
     * ---------------------------------------------------------------------
     *
     * In production envs, only command names appear:
     *
     *     app → imgs → resize
     *
     * When `ZEXI_ENV` is `testing`, `dev`, or `development`, each node is
     * annotated with its mode and (if applicable) proxy provenance:
     *
     *     app (static) → imgs (static, via:delegator) → resize (static)
     *
     * @returns The path string from root to this command.
     * @since 1.0.0
     */
    get cmdChain(): string {
        const isDev = isDevEnv();

        // Walk the owner chain upward
        const nodes: CLICommand<CommandMode>[] = [];
        let cursor: CLICommand<CommandMode> | null = this;
        while (cursor) {
            nodes.unshift(cursor);
            cursor = cursor.owner;
        }

        return nodes.map(cmd => {
            if (!isDev) {
                return cmd.name;
            }
            const parts: string[] = [cmd.mode];
            if (cmd.proxiation.enabled && cmd.proxiation.type) {
                parts.push(`via:${cmd.proxiation.type}`);
            }
            return `${cmd.name} (${parts.join(', ')})`;
        }).join(' → ');
    }

    /**
     * Gets the command mode.
     *
     * `'static'` commands may contain subcommands; `'dynamic'` commands
     * cannot, and the parser collects their ordinary tokens as loose
     * arguments.
     *
     * @returns The mode, fixed at construction.
     * @since 1.0.0
     */
    get mode(): M { return this.#_mode; }

    /**
     * Gets the canonical, normalized name of this command.
     *
     * Used as the lookup key in the parent's {@link CLICommandManager} and as
     * the first segment of {@link cmdChain} and {@link help} output.
     *
     * @returns The command name.
     * @since 1.0.0
     */
    get name(): CommandName { return this.#_name; }

    /**
     * Gets the parent command that owns this one, or `null` if this is the
     * root.
     *
     * Set once by {@link set.owner} during attachment. The owner chain is
     * walked by {@link cmdChain} and {@link help} to produce the full path.
     *
     * @returns The owner, or `null` for the root.
     * @since 1.0.0
     */
    get owner(): CLICommand<CommandMode> | null { return this.#_owner; }

    /**
     * Gets the command's aliases as an array.
     *
     * Each alias is an alternative name for the command, resolved alongside
     * the canonical name during command lookup.
     *
     * @returns A new array of alias names.
     * @since 1.0.0
     */
    get aliases(): CommandName[] {
        return Array.from(this.#_aliases);
    }

    /**
     * Gets the command's description.
     *
     * Displayed in {@link help} output. `undefined` if no description has been
     * set.
     *
     * @returns The description, or `undefined`.
     * @since 1.0.0
     */
    get description(): string | undefined { return this.#_description; }

    /**
     * Gets the subcommand manager, present only on static commands.
     *
     * For `'static'` commands, returns the {@link CLICommandManager} that
     * holds both regular child commands and attached {@link ZexiCLIProxy}
     * envelopes. For `'dynamic'` commands, returns `undefined`.
     *
     * The conditional return type is encoded at the TypeScript level as
     * `M extends 'static' ? CLICommandManager : undefined`.
     *
     * @returns The command manager for static commands, or `undefined` for
     * dynamic commands.
     * @since 1.0.0
     */
    get commands(): M extends 'static' ? CLICommandManager : undefined {
        if (this.mode === 'static') {
            return this.#_commands! as M extends 'static' ? CLICommandManager : undefined;
        }

        return undefined as M extends 'static' ? CLICommandManager : undefined;
    }

    /**
     * Gets the option manager for this command.
     *
     * Holds the command's declared options (name, abbreviation, data type,
     * default, required flag). The built-in `--help` / `-h` option is
     * injected by the runner during option construction, not stored here.
     *
     * @returns The option manager.
     * @since 1.0.0
     */
    get options(): CLIOptionManager { return this.#_options; }

    /**
     * Generate Help Text
     * ------------------
     *
     * Produces a multi-section help string for this command, used by the
     * runner when `--help` / `-h` is supplied and when a command with no
     * action is executed.
     *
     * ---------------------------------------------------------------------
     * 🔷 SECTIONS
     * ---------------------------------------------------------------------
     *
     * 1. **Command** — the logical path from root to this command.
     *    Dispatcher proxy delegators are omitted from the displayed path.
     *
     * 2. **Mode** — `'static'` or `'dynamic'`. Dev-env only.
     *
     * 3. **Description** — if set.
     *
     * 4. **Usage** — one or two usage variants depending on whether the
     *    command has an action/middleware and visible subcommands.
     *    Commands with both show separate usage variants for direct
     *    execution and subcommand invocation. Dynamic commands show
     *    `<path...>` only when they accept dynamic paths.
     *
     * 5. **Aliases** — if any.
     *
     * 6. **Options** — each option's long/short names, value hint,
     *    description, and details (required/optional, type, default).
     *
     * 7. **Subcommands** — for static commands, every visible child
     *    (native + delegator namespace + dispatcher-lifted), sorted
     *    alphabetically.
     *
     * ---------------------------------------------------------------------
     * 🔷 MARKER VISIBILITY
     * ---------------------------------------------------------------------
     *
     * Internal markers (command mode, proxy provenance) are suppressed
     * in production. They appear only when `ZEXI_ENV` is `testing`,
     * `dev`, or `development`.
     *
     * Proxies themselves never appear in the output — only their target
     * commands, indistinguishable from native subcommands.
     *
     * @returns The help text as a single newline-joined string.
     * @since 1.0.0
     */
    get help(): string {
        const isDev = isDevEnv();
        const fullPath = (() => {
            const nodes: CLICommand<CommandMode>[] = [];
            let cursor: CLICommand<CommandMode> | null = this;

            while (cursor) {
                if (cursor.proxiation.enabled && cursor.proxiation.type === 'dispatcher') {
                    nodes.unshift(cursor.owner!);
                    cursor = cursor.owner!.owner;
                } else {
                    nodes.unshift(cursor);
                    cursor = cursor.owner;
                }
            }

            return nodes.map(cmd => cmd.name).join(' ');
        })();

        const formatOption = (name: string, required: boolean): string => {
            return required ? `<${name}>` : `[${name}]`;
        };

        const lines: string[] = [];
        lines.push(`Command: ${fullPath}`);

        if (isDev) {
            lines.push(`Mode: ${this.mode}`);
        }

        if (this.description) {
            lines.push(`Description: ${this.description}`);
        }

        const hasHandler = !!(
            this.#_handlers.onAction ||
            this.#_handlers.middlewares.length > 0
        );

        const options = this.options.list();

        const hasSubcommands = this.mode === 'static'
            && (this.commands?.visibleChildren.length ?? 0) > 0;

        const getUsageParts = (includeSubcommand: boolean) => {
            const usageParts = [fullPath];

            if (this.mode === 'static') {
                if (includeSubcommand && hasSubcommands) {
                    usageParts.push('[subcommand]');
                }
            } else if (hasSubcommands) {
                usageParts.push('<path...>');
            }

            if (options.length > 0) {
                usageParts.push('[options]');
            }

            return usageParts.join(' ');
        };

        const usageVariants = hasHandler && hasSubcommands
            ? [
                getUsageParts(false),
                getUsageParts(true)
            ]
            : [
                getUsageParts(true)
            ];

        if (usageVariants.length > 1) {
            lines.push('Usage:');
            for (const usage of usageVariants) {
                lines.push(`- ${usage}`);
            }
        } else {
            lines.push(`Usage: ${usageVariants[0]}`);
        }

        if (this.aliases.length > 0) {
            lines.push('');
            lines.push(`Aliases: ${this.aliases.join(', ')}`);
        }

        if (options.length > 0) {
            lines.push('');
            lines.push('Options:');
            for (const option of options) {
                const names = [`--${option.name}`];
                if (option.abbrev) {
                    names.push(`-${option.abbrev}`);
                }

                const valueHint = option.dataType === 'boolean'
                    ? ''
                    : ` ${formatOption(option.dataType, option.required)}`;

                const details: string[] = [];
                details.push(option.required ? 'required' : 'optional');
                details.push(`type:${option.dataType}`);
                if (option.defaultValue !== undefined) {
                    details.push(`default:${String(option.defaultValue)}`);
                }

                if (option.description) {
                    lines.push(`  ${names.join(', ')}${valueHint} - ${option.description} (${details.join(', ')})`);
                } else {
                    lines.push(`  ${names.join(', ')}${valueHint} (${details.join(', ')})`);
                }
            }
        }

        if (this.mode === 'static') {
            const manager = this.commands;
            if (manager) {
                const visible = [...manager.visibleChildren];
                if (visible.length > 0) {
                    visible.sort((a, b) => a.cmd.name.localeCompare(b.cmd.name));

                    // Build the name+aliases label for each subcommand.
                    // In dev envs, append the marker inside the label so column
                    // alignment accounts for the extra width.
                    const labels = visible.map(({ cmd, provenance }) => {
                        const parts: string[] = [cmd.name, ...cmd.aliases];
                        if (isDev) {
                            const markerParts: string[] = [cmd.mode];
                            if (provenance !== 'native') {
                                markerParts.push(`via:${provenance}`);
                            }
                            parts.push(`(${markerParts.join(', ')})`);
                        }
                        return parts.join(', ');
                    });

                    const labelWidth = Math.max(...labels.map(l => l.length));
                    const pad = labelWidth + 3;

                    lines.push('');
                    lines.push('Subcommands:');
                    for (let i = 0; i < visible.length; i++) {
                        const { cmd } = visible[i];
                        const label = labels[i];
                        const description = cmd.description;

                        if (description) {
                            lines.push(`  ${label.padEnd(pad)}- ${description}`);
                        } else {
                            // No description: just the label, no dangling dash.
                            lines.push(`  ${label}`);
                        }
                    }
                }
            }
        }

        return lines.join('\n');
    }

    /**
     * Gets the `onRun` handler, if this command represents an application root.
     *
     * Returns the stored handler when the command is static and either has no
     * owner or represents a proxied application root.
     *
     * A proxied application root may have an owner because it is attached to
     * another application through a proxy. Its application-level `onRun`
     * handler must remain accessible despite that ownership.
     *
     * Ordinary child commands and dynamic commands cannot expose an `onRun`
     * handler.
     *
     * @returns The application-level `onRun` handler, or `undefined`.
     * @since 1.0.0
     */
    get onRun(): CLIAppHandler | undefined {
        if (
            this.mode === 'static' && (
                !this.#_owner ||
                this.#_proxiation.enabled
            )
        ) {
            return this.#_handlers.onRun;
        }

        return undefined;
    }

    /**
     * Execute the Command's Middleware → Action Pipeline
     * -------------------------------------------------
     *
     * The internal entry point for executing the final resolved command.
     * Direct external calls are blocked; the runner must supply
     * {@link ZexiCommandSymbol} via the `via` parameter.
     *
     * ---------------------------------------------------------------------
     * 🔷 PIPELINE
     * ---------------------------------------------------------------------
     *
     * If the command has an action or any middleware, {@link compose} builds a
     * single runner that executes middleware sequentially, then the action if
     * not terminated. The action's return value becomes the return value of
     * this method (and ultimately of `app.run()`).
     *
     * ---------------------------------------------------------------------
     * 🔷 NO-ACTION FALLBACK
     * ---------------------------------------------------------------------
     *
     * If the command has neither action nor middleware, the command's
     * {@link help} text is printed via {@link zexiTerminal.info} with
     * `ansi: false`, and `undefined` is returned. This lets a bare command
     * name print its own help without defining an explicit action.
     *
     * @param ctx The command context snapshot for this command.
     * @param via Internal authorization symbol; must be
     * {@link ZexiCommandSymbol}.
     * @returns The action's return value, or `undefined` if the no-action
     * fallback ran.
     * @throws {Error} If `via` is not {@link ZexiCommandSymbol}.
     * @since 1.0.0
     */
    async execute(ctx: CommandContext, via?: symbol): Promise<unknown> {
        if (via !== ZexiCommandSymbol) {
            throw new Error(`Access Denied: Unable to execute command "${this.name}" directly`);
        }

        if (this.#_handlers.onAction || this.#_handlers.middlewares.length > 0) {
            const runner = compose(this.#_handlers.middlewares, this.#_handlers.onAction);
            return await runner(ctx);
        } else {
            zexiTerminal.info(this.help, { ansi: false });
            return;
        }
    }

    /**
     * Execute the Command's `onSeen` Handler
     * --------------------------------------
     *
     * Internal entry point for firing this command's `onSeen` handler during
     * traversal. Direct external calls are blocked; the runner must supply
     * {@link ZexiCommandSymbol} via the `via` parameter.
     *
     * ---------------------------------------------------------------------
     * 🔷 OPTIONAL HANDLER
     * ---------------------------------------------------------------------
     *
     * If no `onSeen` handler is registered, this is a no-op. Otherwise the
     * handler is awaited; its return value is discarded (seen handlers are
     * observers, not producers of the run result).
     *
     * @param ctx The command context snapshot for this command.
     * @param via Internal authorization symbol; must be
     * {@link ZexiCommandSymbol}.
     * @throws {Error} If `via` is not {@link ZexiCommandSymbol}.
     * @since 1.0.0
     */
    async handleSeen(ctx: CommandContext, via?: symbol): Promise<void> {
        if (via !== ZexiCommandSymbol) {
            throw new Error(`Access Denied: Unable to execute command "${this.name}" directly`);
        }

        if (this.#_handlers.onSeen) {
            await this.#_handlers.onSeen(ctx);
        }
    }

    /**
     * ---------------------------------------------------------------------
     * 🔷 Retrieve Internal Handlers (Testing Only)
     * ---------------------------------------------------------------------
     *
     * Provides access to a command's internally registered handlers.
     *
     * This method exists exclusively to support unit tests that need to
     * inspect handler registration without executing the command lifecycle.
     * It exposes the registered action, run, and seen handlers, along with
     * a copy of the command's middleware collection.
     *
     * Access is restricted to callers authorized with {@link ZexiCommandSymbol}
     * and is only permitted when `ZEXI_ENV` is set to `"testing"`.
     *
     * This method is not intended for application code or general runtime
     * use. It is an implementation-level testing utility and must not be
     * relied upon as part of Zexi's public API.
     *
     * @param cmd - The command whose internal handlers are being inspected.
     * @param via - Internal authorization symbol required to access the handlers.
     *
     * @returns An object containing the command's registered handlers:
     * - `onAction` - The command's action handler, if registered.
     * - `onRun` - The command's run handler, if registered.
     * - `onSeen` - The command's seen handler, if registered.
     * - `middlewares` - A shallow copy of the registered middleware collection.
     *
     * @throws {Error} If the caller does not provide the required authorization
     * symbol or if the current environment is not `"testing"`.
     */
    static getHandlers(cmd: CLICommand<CommandMode>, via?: symbol) {
        if (process.env.ZEXI_ENV !== 'testing') {
            throw new Error(`Access Denied: The "${cmd.name}" command's internal handlers can only be accessed in the testing environment.`);
        }

        if (via !== ZexiCommandSymbol) {
            throw new Error(`Access Denied: Unable to get the "${cmd.name}" command's internal handlers.`)
        }

        return {
            onAction: cmd.#_handlers.onAction,
            onRun: cmd.#_handlers.onRun,
            onSeen: cmd.#_handlers.onSeen,
            middlewares: [...cmd.#_handlers.middlewares]
        }
    }
}

export default CLICommand;