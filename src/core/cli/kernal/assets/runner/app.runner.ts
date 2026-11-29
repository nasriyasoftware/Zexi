import zexiTerminal from "../../../../terminal/zexi.terminal";
import styler from "../../../../terminal/styling/styler";
import CommandContext from "./context/cmd.context";
import OptionData from "../option/option.data";
import CLIOption from "../option/option";
import AppRunnerContext from "./context/runner.ctx";
import CLICommand from "../commands/core/assets/cli.command";
import CLIRuntimeError from "../../utils/runtime.error";
import { TasksQueue } from "@nasriya/atomix/tools";
import { normalizeName } from "../../utils/utils";
import { constructOptions, TokensParser } from "./helpers";
import { ZexiCommandSymbol, ZexiOptionPreservedNamesOverrideSymbol } from "../keys";
import type { ZexiApp } from "../app/app";
import type { CLIOptionToken } from "./types";
import type { OptionDataType } from "../option/types";
import type { CommandName, OptionID } from "../../types/types";
import type { CLICommandManager } from "../commands/core/assets/cli.cmd.manager";
import type { CommandContextData, CommandContextOptions, CommandMode } from "../commands/core/types";

/**
 * Built-in `--help` / `-h` Option Definition
 * ------------------------------------------
 *
 * A single, framework-owned {@link CLIOption} reserved on every command's
 * option set so that help interception is uniformly available without
 * requiring application code to declare it.
 *
 * Constructed with {@link ZexiOptionPreservedNamesOverrideSymbol} so the
 * option manager permits the reserved names `help` and `h` despite the
 * framework's preserved-name rules.
 *
 * ---------------------------------------------------------------------
 * 🔷 USAGE
 * ---------------------------------------------------------------------
 *
 * - Injected into the per-command option list during
 *   {@link AppRunner}`.#_helpers.parsing.constructOptions`, alongside the
 *   command's user-declared options.
 *
 * - Recognized separately from user-declared options during unknown-option
 *   detection so `--help` is never reported as an unknown parameter.
 *
 * - Read from the resolved command context in {@link AppRunner.run}: when its
 *   value is `true`, the runner short-circuits the executable pipeline and
 *   prints the target's help text instead of running the action.
 *
 * @since 1.0.0
 */
const helpOption = new CLIOption({
    name: 'help',
    abbrev: 'h',
    dataType: 'boolean',
    defaultValue: false
}, ZexiOptionPreservedNamesOverrideSymbol);

/**
 * Zexi CLI Application Runner
 * ---------------------------
 *
 * The central execution engine for a Zexi CLI application. The runner is
 * responsible for turning `process.argv` into a resolved command, an
 * accumulated option set, a queue of lifecycle handlers, and finally a
 * single executed action whose return value becomes the result of
 * {@link ZexiApp.run}.
 *
 * ---------------------------------------------------------------------
 * 🔷 ARCHITECTURE
 * ---------------------------------------------------------------------
 *
 * The runner is built around three cooperating components:
 *
 * 1. {@link AppRunnerContext}
 *    - Shared invocation state: the frozen raw argv, a single token pointer,
 *      the resolved command path, the accumulated typed-option map, and the
 *      post-`--` positional arguments.
 *    - Also owns the invocation-wide error slot used to expose lifecycle
 *      handler failures to the execution pipeline.
 *
 * 2. {@link TokensParser}
 *    - Incremental, command-aware parser sharing the pointer owned by the
 *      context.
 *    - Owns pending-word state; the context owns command-resolution state.
 *    - Both advance over the same raw argv token sequence.
 *
 * 3. {@link TasksQueue}
 *    - Prioritized task queue that drains queued lifecycle handlers
 *      (`onRun`, `onSeen`) in a deterministic order.
 *    - On the first rejected task, assigns the original rejection reason
 *      directly to the context's error slot and cancels all pending tasks.
 *
 * ---------------------------------------------------------------------
 * 🔷 INCREMENTAL PARSING MODEL
 * ---------------------------------------------------------------------
 *
 * Unlike a pre-resolution parser that consumes all options up front, this
 * runner parses options against each command's local definitions as that
 * command becomes the current target.
 *
 * The parser stops after consuming the next ordinary token and exposes that
 * token as its pending word. The runner compares the word with the current
 * command's children; only a matched command word is appended to the resolved
 * path and descent continues. Non-matching tokens are left for the current
 * target to consume (dynamic commands collect them as loose arguments;
 * static commands leave them as unknown input).
 *
 * Token classification after the breakpoint:
 *
 * - Ordinary tokens before `--` → parsed as options or collected as dynamic
 *   arguments by a dynamic command.
 * - Tokens after `--` → positional arguments, never parsed as options.
 *
 * ---------------------------------------------------------------------
 * 🔷 COMMAND RESOLUTION
 * ---------------------------------------------------------------------
 *
 * The walker descends through the static command tree by repeatedly calling
 * {@link CLICommandManager.find} on the current target with the pending word.
 *
 * Three match outcomes drive traversal:
 *
 * - Regular subcommand
 *   → `match.proxiation.enabled === false`
 *   → normal descent; `onSeen` queued.
 *
 * - Delegator proxy target
 *   → `match.proxiation.enabled === true && match.proxiation.type === 'delegator'`
 *   → `match` is the target app's root command
 *   → the target app's own `onRun` is queued as a `proxy_run` task in path
 *     order, then `onSeen` is queued
 *   → descent continues into the target app's command tree on the next
 *     iteration
 *
 * - Dispatcher proxy lifted subcommand
 *   → `match.proxiation.enabled === false` (proxiation lives on the target
 *     app, not on its lifted children)
 *   → behaves as a regular subcommand of the parent; the target app's name is
 *     invisible in the path and its `onRun` is never fired
 *
 * A dynamic target terminates descent: remaining ordinary tokens are collected
 * as loose arguments for that command and option parsing continues until `--`.
 *
 * ---------------------------------------------------------------------
 * 🔷 HANDLER EXECUTION ORDER
 * ---------------------------------------------------------------------
 *
 * Lifecycle handlers are queued during traversal and drained once by
 * {@link AppRunner.run} via {@link TasksQueue.run}.
 *
 * Priority model:
 *
 * - `root_run` → priority `1` (the root application's `onRun`)
 * - `proxy_run` → priority `2` (a delegator target's `onRun`)
 * - `seen` → priority `2` (any command's `onSeen`)
 *
 * The queue runs strictly by priority, FIFO within a priority. Because
 * `root_run` is the only priority-1 task and is added last (in `run()`), it
 * executes first; everything else executes in insertion order, which is
 * path order.
 *
 * For `app imgs resize` the effective order is:
 *
 *     root.onRun → root.onSeen → imgs.onRun → imgs.onSeen → resize.onSeen
 *
 * If a lifecycle handler rejects, its original rejection reason is assigned
 * to the context's error slot and pending tasks are cancelled.
 *
 * ---------------------------------------------------------------------
 * 🔷 ERROR MODEL
 * ---------------------------------------------------------------------
 *
 * The runner handles failures through three distinct paths:
 *
 * 1. Lifecycle handler failures
 *    - Captured by the `TasksQueue` task's `onReject` callback.
 *    - The original rejection reason is assigned directly to `ctx.error`.
 *    - The queue requests cancellation of all pending tasks, preventing
 *      subsequent lifecycle handlers from executing.
 *    - These failures are not converted into {@link CLIRuntimeError}.
 *
 * 2. Parsing failures
 *    - Thrown synchronously from
 *      {@link AppRunner.#_helpers.parsing.constructOptions} as
 *      {@link CLIRuntimeError} instances with a `[option:<reason>]` prefix
 *      and the underlying `Error` as `cause`.
 *    - Propagate out of `getExecContext` directly to `run()`'s caller.
 *
 * 3. Executable pipeline failures
 *    - Handled at the `run()` boundary.
 *    - Wrapped as {@link CLIRuntimeError} before being propagated to the
 *      caller.
 *
 * After the lifecycle-handler queue drains, {@link AppRunner.run} checks
 * `ctx.error`. If an error was recorded, it is propagated before reaching
 * the help short-circuit or executable pipeline.
 *
 * ---------------------------------------------------------------------
 * 🔷 HELP SHORT-CIRCUIT
 * ---------------------------------------------------------------------
 *
 * If, after the handler queue drains successfully, the resolved context's
 * `help` option is `true`, the runner prints the target command's
 * {@link CLICommand.help} text via `zexiTerminal.info` with `ansi: false` and
 * returns `undefined` without invoking the executable action.
 *
 * ---------------------------------------------------------------------
 * 🔷 SIDE EFFECTS
 * ---------------------------------------------------------------------
 *
 * - Reads `process.argv.slice(2)` at construction.
 * - Mutates {@link AppRunnerContext}: appends resolved command words, parsed
 *   options, and post-break arguments.
 * - Enqueues tasks on a {@link TasksQueue} and drains them.
 * - Writes the original rejection reason to `ctx.error` on lifecycle
 *   handler failure.
 * - Emits terminal output for unknown-option warnings and help text.
 *
 * ---------------------------------------------------------------------
 * 🔷 INVARIANTS
 * ---------------------------------------------------------------------
 *
 * - The raw argv snapshot is frozen; the token pointer is the only cursor.
 * - Only one `root_run` task may be enqueued per invocation (enforced by a
 *   stable task id).
 * - A lifecycle-handler rejection requests cancellation of pending tasks.
 * - The `#_running` flag is reset in a `finally` block even if the pipeline
 *   throws.
 *
 * ---------------------------------------------------------------------
 * @since 1.0.0
 */
export class AppRunner {
    /**
     * Shared invocation state for this runner.
     *
     * Owns the frozen raw argv, the single token pointer shared with
     * {@link #_parser}, the resolved command path, the accumulated typed
     * options, the post-`--` positional arguments, and the invocation-wide
     * runtime-error slot.
     *
     * @since 1.0.0
     */
    readonly #_context: AppRunnerContext;

    /**
     * Incremental parser sharing the pointer owned by {@link #_context}.
     *
     * The parser owns pending-word state; the context owns command-resolution
     * state. Both advance over the same raw argv token sequence.
     *
     * @since 1.0.0
     */
    readonly #_parser: TokensParser;

    /**
     * Whether {@link run} is currently executing.
     *
     * Set to `true` at the start of {@link run} and reset in the `finally`
     * block. Used to guard against re-entrant invocation.
     *
     * @since 1.0.0
     */
    #_running = false

    /**
     * Creates a runner for a root application and snapshots the current argv.
     *
     * Only `process.argv.slice(2)` is treated as CLI input. Parsing is deferred
     * until command resolution in {@link run}, so each option is interpreted
     * using the definitions of the current command target rather than a single
     * global schema.
     *
     * @param appCMD Root application command containing the command tree and
     * application-level handlers.
     * @since 1.0.0
     */
    constructor(appCMD: CLICommand<'static'>) {
        const raw = process.argv.slice(2);

        // construct the context:
        this.#_context = new AppRunnerContext({ raw, appCMD });
        this.#_parser = new TokensParser(this.#_context.pointer);
    }

    /**
     * Internal Operations
     * -------------------
     *
     * Grouped helpers that implement the runner's three concerns: command-path
     * traversal and context construction, target-aware token parsing and typed
     * option construction, handler queueing, runtime-error capture, and
     * terminal styling for diagnostic output.
     *
     * The grouping is organizational only; every member closes over the
     * runner instance and shares {@link #_context} and {@link #_parser}.
     *
     * @since 1.0.0
     */
    /**
     * Command-path traversal and command-context snapshot construction.
     *
     * @since 1.0.0
     */
    readonly #_helpers = {
        context: {
            /**
             * Resolve the Execution Context
             * -----------------------------
             *
             * Walks the static command tree as far down as the pending words
             * allow, parsing each target's options against the token stream as
             * it descends, and queues lifecycle handlers for every encountered
             * command plus any delegator target's `onRun`.
             *
             * ---------------------------------------------------------------------
             * 🔷 TRAVERSAL ALGORITHM
             * ---------------------------------------------------------------------
             *
             * 1. Seed the response with the root command and its initial context.
             *    If no pending word exists, the root is parsed via
             *    {@link getContext}; otherwise a context is built from the
             *    already-accumulated state without re-parsing.
             *
             * 2. Queue the root command's `onSeen` handler.
             *
             * 3. While a pending word exists:
             *    a. Normalize the word and look it up against the current
             *       target's children via {@link CLICommandManager.find}.
             *    b. On no match, stop — the remaining tokens belong to the
             *       current target (loose arguments for a dynamic command,
             *       unknown input otherwise).
             *    c. On match, push the word to the resolved path, advance the
             *       target, and build its context via {@link getContext}.
             *    d. If the matched command is a delegator proxy target
             *       (`proxiation.enabled && proxiation.type === 'delegator'`),
             *       queue its `onRun` as a `proxy_run` task before its
             *       `onSeen`.
             *    e. Queue the matched command's `onSeen` handler.
             *    f. If the matched command is dynamic, stop — remaining tokens
             *       are its loose arguments.
             *
             * Each queued handler closes over the context snapshot created at
             * the moment its command was encountered, so handlers observe the
             * option set as it existed at their depth, not as it exists after
             * full traversal.
             *
             * ---------------------------------------------------------------------
             * 🔷 PROXIATION HANDLING
             * ---------------------------------------------------------------------
             *
             * When {@link CLICommandManager.find} matches a delegator proxy, it
             * returns the target app's root command (not the proxy envelope).
             * That root carries `proxiation.type === 'delegator'` because
             * {@link CLICommandManager.add} set it at attach time.
             *
             * The runner fires the target app's `onRun` exactly once per
             * delegation entry, in path order, interleaved with `onSeen`
             * handlers. Descent then continues into the target app's command
             * tree on the next loop iteration.
             *
             * Dispatcher proxies are invisible here: their lifted subcommands
             * are matched directly as regular children of the parent, carry no
             * proxiation metadata of their own, and never fire a target
             * `onRun`.
             *
             * ---------------------------------------------------------------------
             * 🔷 RETURN SHAPE
             * ---------------------------------------------------------------------
             *
             * - `target` — the deepest matched command, or the root if no
             *   descent occurred.
             * - `context` — the snapshot for `target`.
             * - `handlers` — a {@link TasksQueue} populated with `seen` and
             *   `proxy_run` tasks in path order; the `root_run` task is added
             *   later by {@link AppRunner.run}.
             *
             * @returns Resolved target, execution context, and queued handler
             * tasks.
             * @since 1.0.0
             */
            getExecContext: () => {
                const ctx = this.#_context;
                const response: {
                    target: CLICommand<CommandMode>;
                    context: CommandContext;
                    handlers: TasksQueue;
                } = {
                    target: ctx.root,
                    context: this.#_parser.nextWord === undefined
                        ? this.#_helpers.context.getContext(ctx.root)
                        : this.#_helpers.context.createContext(
                            ctx.root,
                            ctx.words,
                            new Map(ctx.options),
                        ),
                    handlers: new TasksQueue({ autoRun: false })
                };

                const rootTarget = response.target;
                const rootContext = response.context;

                this.#_helpers.addHandler(
                    'seen', response.handlers,
                    () => rootTarget.handleSeen(rootContext, ZexiCommandSymbol),
                )

                while (this.#_parser.nextWord !== undefined) {
                    const word = this.#_parser.nextWord;

                    const name = normalizeName<CommandName>(word);
                    const match = response.target.commands?.find([name]);

                    if (!match) {
                        throw CLIRuntimeError.create(`"${word}" is not a recognizable "${rootTarget.name}" command. Try running "${rootTarget.cmdChain} --help"`)
                    }

                    ctx.words.push(word);
                    response.target = match;
                    response.context = this.#_helpers.context.getContext(match);

                    if (match.proxiation.enabled && match.proxiation.type === 'delegator') {
                        this.#_helpers.addHandler(
                            'proxy_run', response.handlers,
                            async () => match.onRun?.({
                                raw: [...response.context.raw],
                                path: [...response.context.path],
                                options: (() => {
                                    const options: Record<string, unknown> = {};

                                    for (const option of Object.values(this.#_context.options)) {
                                        options[option.id] = option.value
                                    }

                                    return options;
                                })(),
                                args: response.context.args
                            })
                        );

                    }

                    const seenTarget = response.target;
                    const seenContext = response.context;

                    this.#_helpers.addHandler(
                        'seen', response.handlers,
                        () => seenTarget.handleSeen(seenContext, ZexiCommandSymbol)
                    );

                    if (response.target.mode === 'dynamic') { break; }
                }

                return response;
            },

            /**
             * Build a Command Context Snapshot
             * --------------------------------
             *
             * Constructs a frozen {@link CommandContext} for a target command
             * at a specific traversal point.
             *
             * ---------------------------------------------------------------------
             * 🔷 ARGUMENT CONSTRUCTION
             * ---------------------------------------------------------------------
             *
             * - Static commands receive the accumulated post-`--` arguments as
             *   positional input; `loose` is empty.
             *
             * - Dynamic commands additionally receive the ordinary tokens
             *   collected by their {@link parseFor} call as `loose` input.
             *
             * - `args.all` is `loose` followed by `positional` for dynamic
             *   commands, and equals `positional` for static commands.
             *
             * Tokens after `--` are always positional and are never parsed as
             * options.
             *
             * ---------------------------------------------------------------------
             * 🔷 IMMUTABILITY
             * ---------------------------------------------------------------------
             *
             * The supplied path and option map are copied so later traversal
             * cannot mutate an already-created command context. The
             * {@link CommandContext} constructor further freezes its internal
             * fields.
             *
             * @param target Command receiving the context.
             * @param path Command words resolved so far.
             * @param options Accumulated option data at this traversal point.
             * @param dynamicArgs Ordinary tokens collected for a dynamic target.
             * Defaults to an empty array for static targets.
             * @returns A command context snapshot.
             * @since 1.0.0
             */
            createContext: (
                target: CLICommand<CommandMode>,
                path: readonly string[],
                options: CommandContextOptions,
                dynamicArgs: readonly string[] = [],
            ): CommandContext => {
                const context = this.#_context;

                const ctxData: CommandContextData = {
                    raw: context.raw,
                    path: [...path],
                    options: new Map(options),
                    args: {
                        positional: [...context.argsAfterBreak],
                        loose: [],
                        all: [...context.argsAfterBreak]
                    }
                }

                if (target.mode === 'dynamic') {
                    const loose = [...dynamicArgs];
                    const positional = [...context.argsAfterBreak];
                    ctxData.args = {
                        positional,
                        loose,
                        all: [...loose, ...positional]
                    }
                }

                return new CommandContext(ctxData);
            },

            /**
             * Parse and Snapshot a Target's Context
             * -------------------------------------
             *
             * The boundary between command traversal and option construction.
             *
             * Delegates to {@link parseFor} to parse the next token slice
             * against `target`'s option definitions and merge the resulting
             * typed options into the shared context, then builds the target's
             * {@link CommandContext} snapshot via {@link createContext}.
             *
             * The dynamic argument list returned by `parseFor` is forwarded to
             * `createContext` so dynamic commands receive their loose tokens;
             * it is not accumulated on {@link AppRunnerContext}.
             *
             * @param target Command whose definitions apply to the next tokens.
             * @returns A context snapshot for the target.
             * @since 1.0.0
             */
            getContext: (target: CLICommand<CommandMode>): CommandContext => {
                const context = this.#_context;
                const dynamicArgs = this.#_helpers.parsing.parseFor(target);

                return this.#_helpers.context.createContext(
                    target,
                    context.words,
                    new Map(context.options),
                    dynamicArgs,
                );
            }
        },

        /**
         * Target-Aware Token Parsing and Typed Option Construction
         * --------------------------------------------------------
         *
         * @since 1.0.0
         */
        parsing: {
            /**
             * Parse Tokens Against One Command's Option Schema
             * ------------------------------------------------
             *
             * Drives the parser for one command and merges the resulting typed
             * option data into the invocation-wide option map.
             *
             * ---------------------------------------------------------------------
             * 🔷 INCREMENTAL SEMANTICS
             * ---------------------------------------------------------------------
             *
             * This method intentionally does not parse descendant options before
             * their commands are reached. Each call consumes the next token
             * slice that belongs to `cmd`, advancing the shared pointer.
             *
             * ---------------------------------------------------------------------
             * 🔷 ARGUMENT ACCUMULATION
             * ---------------------------------------------------------------------
             *
             * - Tokens after `--` are appended to the shared positional list
             *   (`ctx.argsAfterBreak`).
             * - Ordinary tokens collected after entering a dynamic command are
             *   returned as `dynamic` for the caller to forward to
             *   {@link createContext}.
             *
             * The dynamic argument list is per-parse and is not accumulated on
             * the context.
             *
             * @param cmd Command whose definitions are used for this parse.
             * @returns Ordinary dynamic arguments collected by this parse.
             * @since 1.0.0
             */
            parseFor: (cmd: CLICommand<CommandMode>): string[] => {
                const ctx = this.#_context;
                const parsRes = this.#_parser.parseFor(cmd);

                // Update context args
                if (parsRes.args.afterBreak.length > 0) {
                    ctx.argsAfterBreak.push(...parsRes.args.afterBreak);
                }

                // Update context options
                const options = this.#_helpers.parsing.constructOptions(parsRes.options, cmd);
                for (const option of options) {
                    ctx.options.set(option.definition.name, option);
                }

                return parsRes.args.dynamic;
            },

            /**
             * Construct Typed Option Data for One Command
             * --------------------------------------------
             *
             * Converts raw parser tokens into typed {@link OptionData} entries
             * for one command, applying coercion rules, defaults, and required
             * checks.
             *
             * ---------------------------------------------------------------------
             * 🔷 UNKNOWN OPTION HANDLING
             * ---------------------------------------------------------------------
             *
             * Unknown identifiers (not declared on `target` and not the
             * built-in `help`/`h`) are collected and reported once via
             * `zexiTerminal.warn` with `ansi: false`. They do not prevent
             * option construction; the warning is purely diagnostic.
             *
             * ---------------------------------------------------------------------
             * 🔷 OPTION RESOLUTION
             * ---------------------------------------------------------------------
             *
             * For each declared option (plus the built-in `helpOption`):
             *
             * 1. Determine the input identifier: the long name takes precedence
             *    over the abbreviation when both are present.
             * 2. If an input value exists:
             *    - Reject `--no-<name>` negation on non-boolean options.
             *    - Coerce the raw value to the option's `dataType`.
             * 3. If no input value exists:
             *    - Throw if the option is required.
             *    - Otherwise use the declared default.
             *
             * ---------------------------------------------------------------------
             * 🔷 COERCION RULES
             * ---------------------------------------------------------------------
             *
             * - `string`  → returned as-is.
             * - `boolean` → `true` when bare, parsed from `"true"`/`"false"`
             *   strings, else rejected.
             * - `number`  → `Number(value)`; rejected on `NaN`.
             * - `date`    → `new Date(value)`; rejected on invalid time.
             *
             * ---------------------------------------------------------------------
             * 🔷 ERROR CATEGORIES
             * ---------------------------------------------------------------------
             *
             * All failures throw {@link CLIRuntimeError} with a `[option:<reason>]`
             * prefix on the outer message (for log categorization) and the
             * human-readable {@link Error} as `cause` (for end-user display):
             *
             * - `[option:invalid_negation]`   — `--no-<name>` on a non-boolean.
             * - `[option:invalid_boolean]`    — uncoercible boolean input.
             * - `[option:invalid_number]`     — non-numeric input.
             * - `[option:invalid_date]`       — unparseable date input.
             * - `[option:missing_required]`   — required option not supplied.
             *
             * ---------------------------------------------------------------------
             * @param cliOptions Tokens parsed for the current command.
             * @param target Command whose option definitions are applied.
             * @returns Typed option data to merge into the invocation context.
             * @throws {CLIRuntimeError} When a negated value targets a
             * non-boolean option, a value cannot be coerced, or a required
             * option is missing.
             * @since 1.0.0
             */
            constructOptions: (cliOptions: CLIOptionToken[], target: CLICommand<CommandMode>): OptionData[] => {
                const inputOptions = constructOptions(cliOptions);
                const options: OptionData[] = [];

                // Detect unknown options
                {
                    const unknownOptions = new Set<OptionID>();
                    for (const key in inputOptions) {
                        const option = inputOptions[key as OptionID];

                        if (option.id === helpOption.name || option.id === helpOption.abbrev) {
                            continue;
                        }

                        if (!target.options.find([option.id])) {
                            unknownOptions.add(option.id);
                        }
                    }

                    if (unknownOptions.size > 0) {
                        const { yellow } = this.#_helpers.color;
                        const uo = Array.from(unknownOptions);

                        const cmdName = styler.format(target.name, { color: 'yellow', style: 'bold' });
                        const parameters = uo.map(u => styler.format(`"${u}"`, { color: 'yellow', style: 'underline' })).join(', ')
                        const message = [
                            `${yellow(`[WARNING] Unknown CLI parameters detected for command "`)}${cmdName}${yellow('".')}`,
                            `${yellow(' - Parameters:')}     ${parameters}${yellow('.')}`,
                            `${yellow(` - Execution CMD:  ${target.cmdChain}`)}`,
                            ''
                        ].join('\n');

                        zexiTerminal.warn(message, { ansi: false });
                    }
                }

                // Construct options
                {
                    const constructDef = (optionDef: CLIOption<OptionDataType>) => {
                        const nameId = optionDef.name in inputOptions ? optionDef.name : null;
                        const abbrevId = optionDef.abbrev && optionDef.abbrev in inputOptions ? optionDef.abbrev : null;

                        const identifier = nameId || abbrevId;

                        const value = (() => {
                            if (identifier) {
                                const inputOption = inputOptions[identifier];

                                if (inputOption.negated && optionDef.dataType !== 'boolean') {
                                    throw CLIRuntimeError.create(`Negated option "--no-${optionDef.name}" can only be used with a boolean option in command "${target.name}"`);
                                }

                                const inputValue = inputOption.value;

                                switch (optionDef.dataType) {
                                    case 'string': {
                                        return inputValue;
                                    }

                                    case 'boolean': {
                                        if (typeof inputValue === 'boolean') { return inputValue; }

                                        if (inputValue === undefined) {
                                            return true;
                                        } else if (inputValue === 'true' || inputValue === 'false') {
                                            return inputValue === 'true';
                                        } else {
                                            throw CLIRuntimeError.create(`Invalid boolean value "${inputValue}" for option "${optionDef.name}" in command "${target.name}"`);
                                        }
                                    }

                                    case 'number': {
                                        if (typeof inputValue === 'number') { return inputValue; }

                                        const parsed = Number(inputValue);
                                        if (Number.isNaN(parsed)) {
                                            throw CLIRuntimeError.create(`Invalid number value "${inputValue}" for option "${optionDef.name}" in command "${target.name}"`);
                                        }

                                        return parsed;
                                    }

                                    case 'date': {
                                        const value = new Date(inputValue as string);
                                        if (isNaN(value.getTime())) {
                                            throw CLIRuntimeError.create(`Invalid date value "${inputValue}" for option "${optionDef.name}" in command "${target.name}"`);
                                        }

                                        return value;
                                    }
                                }
                            } else {
                                if (optionDef.required) {
                                    throw CLIRuntimeError.create(`Option "${optionDef.name}" is required in command "${target.name}"`);
                                }

                                return optionDef.defaultValue;
                            }
                        })();

                        const data = new OptionData(optionDef, value);
                        options.push(data);

                        return data;
                    }

                    const helpData = constructDef(helpOption);
                    if (helpData.value === true) {
                        return options;
                    }

                    for (const optionDef of target.options.list()) {
                        constructDef(optionDef);
                    }
                }

                return options;
            }
        },

        /**
          * Enqueue a Lifecycle Handler Task
          * --------------------------------
          *
          * Wraps a lifecycle handler (`onRun` or `onSeen`) as a prioritized task
          * and adds it to the invocation's {@link TasksQueue}.
          *
          * ---------------------------------------------------------------------
          * 🔷 PRIORITY MODEL
          * ---------------------------------------------------------------------
          *
          * - `root_run` → priority `1`. Added once, in {@link AppRunner.run},
          *   after `getExecContext` has populated the rest of the queue. Since
          *   tasks execute by priority, the root `onRun` handler executes first
          *   despite being enqueued last.
          *
          * - `proxy_run` and `seen` → priority `2`. Tasks with the same priority
          *   execute in FIFO order, preserving the intended execution order
          *   across the command path and its delegators.
          *
          * ---------------------------------------------------------------------
          * 🔷 TASK IDENTITY
          * ---------------------------------------------------------------------
          *
          * - `root_run` uses the stable id `'root_run'`. Enqueuing another task
          *   with that id would trigger a queue invariant violation, guarding
          *   against accidentally registering the root `onRun` handler twice.
          *
          * - All other handler types receive a randomly generated numeric id
          *   converted to a string.
          *
          * ---------------------------------------------------------------------
          * 🔷 FAILURE HANDLING
          * ---------------------------------------------------------------------
          *
          * The `onReject` callback:
          *
          * 1. Assigns the original rejection reason directly to
          *    `this.#_context.error`.
          * 2. Requests cancellation of the remaining pending tasks through
          *    `handlers.cancelPending()`.
          *
          * Lifecycle handler failures are stored as-is rather than being
          * converted into {@link CLIRuntimeError}. Cancelling pending tasks
          * prevents subsequent lifecycle handlers from executing after a
          * rejection.
          *
          * @param type The handler category: `root_run`, `proxy_run`, or `seen`.
          * @param handlers The queue to which the task is added.
          * @param handler The asynchronous handler to execute when the task runs.
          * @since 1.0.0
          */
        addHandler: (
            type: 'seen' | 'root_run' | 'proxy_run',
            handlers: TasksQueue,
            handler: () => Promise<void>,
        ) => {
            const priority = type === 'root_run' ? 1 : 2;
            const id = type === 'root_run' ? type : Math.floor(Math.random() * 100000000).toString();

            handlers.addTask({
                id, priority,
                type: `${type}_handler`,
                action: handler,
                onReject: (error) => {
                    this.#_context.error = error;
                    void handlers.cancelPending();
                }
            });
        },

        /**
         * Terminal Styling Helpers
         * ------------------------
         *
         * Small wrappers over {@link styler} used to colorize diagnostic
         * output (e.g., the unknown-option warning).
         *
         * @since 1.0.0
         */
        /**
         * Wraps text in the terminal's yellow style.
         *
         * @param s Text to color.
         * @returns The text wrapped in the terminal's yellow style.
         * @since 1.0.0
         */
        color: {
            yellow: (s: string) => styler.color(s, 'yellow'),
        }
    }

    /**
     * Indicates whether this runner is currently executing.
     *
     * The flag is set for the duration of {@link run}, including delegated
     * execution, and is reset in a `finally` block.
     *
     * @returns `true` while the execution pipeline is active.
     * @since 1.0.0
     */
    get running() {
        return this.#_running;
    }

    /**
     * Resolve and Execute One CLI Invocation
     * --------------------------------------
     *
     * Drives the full execution pipeline for one `process.argv` snapshot:
     * build the execution context, enqueue the root `onRun`, drain the handler
     * queue, short-circuit on `--help`, and finally execute the resolved
     * target's middleware-and-action pipeline.
     *
     * ---------------------------------------------------------------------
     * 🔷 EXECUTION PIPELINE
     * ---------------------------------------------------------------------
     *
     * 1. **Build context.** Call {@link getExecContext} to walk the command
     *    tree, parse each target's options, and queue `seen` and `proxy_run`
     *    tasks in path order.
     *
     * 2. **Enqueue root `onRun`.** Add the root application's `onRun` as a
     *    `root_run` task (priority 1) so it executes before any `seen` or
     *    `proxy_run` handler.
     *
     * 3. **Drain the queue.** `await handlers.run()` executes queued tasks
     *    according to priority, preserving FIFO order within the same
     *    priority. If a handler rejects, its `onReject` callback stores the
     *    original rejection reason in {@link AppRunnerContext.error} and
     *    requests cancellation of pending tasks.
     *
     * 4. **Propagate handler errors.** If `ctx.error` is set, re-throw the
     *    stored rejection reason. Handler failures are propagated directly;
     *    they are not converted into {@link CLIRuntimeError} instances.
     *    This check occurs before the help short-circuit and executable
     *    pipeline.
     *
     * 5. **Help short-circuit.** If the resolved context's `help` option is
     *    `true`, print the target's {@link CLICommand.help} via
     *    `zexiTerminal.info` with `ansi: false` and return `undefined` without
     *    invoking the executable pipeline.
     *
     * 6. **Execute the target.** Call {@link CLICommand.execute} with the
     *    internal command symbol. This runs the target's middleware chain and,
     *    if not terminated, its action. The value returned by the execution
     *    pipeline becomes the return value of `run()`.
     *
     * ---------------------------------------------------------------------
     * 🔷 ERROR PROPAGATION
     * ---------------------------------------------------------------------
     *
     * - **Handler failures:** The original rejection reason is stored in
     *   `ctx.error` and re-thrown directly after the handler queue finishes.
     *   It is not wrapped in {@link CLIRuntimeError}.
     *
     * - **Parsing failures:** Errors thrown from {@link getExecContext}
     *   propagate directly to the caller. Option-parsing validation errors
     *   are already {@link CLIRuntimeError} instances.
     *
     * - **Execution failures:** Errors thrown by {@link CLICommand.execute}
     *   are wrapped as {@link CLIRuntimeError} at the `run()` boundary. The
     *   outer error message identifies the target command and its command
     *   chain, while the original error is retained as its cause.
     *
     * The `#_running` flag is reset in a `finally` block, regardless of
     * whether the pipeline completes successfully or throws.
     *
     * ---------------------------------------------------------------------
     * 🔷 RETURN VALUE
     * ---------------------------------------------------------------------
     *
     * - The value returned by the target's execution pipeline, if executed.
     * - `undefined`, if `--help` short-circuits execution.
     * - `undefined`, if the target has no middleware or action and
     *   {@link CLICommand.execute} prints its help text.
     *
     * @returns The value returned by the executed command pipeline, or
     * `undefined` when execution is short-circuited or has no executable work.
     * @throws {CLIRuntimeError} Errors propagated from option parsing or
     * command execution.
     * @throws {*} The original rejection reason from an application
     * lifecycle handler.
     * @since 1.0.0
     */
    async run(): Promise<unknown> {
        try {
            this.#_running = true;
            const { target, context, handlers } = this.#_helpers.context.getExecContext();

            // #1: Add the main app's onRun
            this.#_helpers.addHandler(
                'root_run', handlers,
                async () => this.#_context.root.onRun?.({
                    raw: [...context.raw],
                    path: [...context.path],
                    options: (() => {
                        const options: Record<string, unknown> = {};

                        for (const option of Object.values(this.#_context.options)) {
                            options[option.id] = option.value
                        }

                        return options;
                    })(),
                    args: context.args
                })
            );

            // #2: Run the seen handlers
            await handlers.run();

            if (this.#_context.error) {
                throw this.#_context.error;
            }

            // Check if the help option was used
            if ((context.options.get('help') as boolean) === true) {
                zexiTerminal.info(target.help, { ansi: false });
                return;
            }

            // #3: Run the execution pipeline
            try {
                // Execute target command
                return await target.execute(context, ZexiCommandSymbol);
            } catch (err) {
                throw CLIRuntimeError.create(err as Error);
            }
        } finally {
            this.#_running = false;
        }
    }
}

export default AppRunner;