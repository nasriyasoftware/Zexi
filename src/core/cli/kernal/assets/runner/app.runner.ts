import zexiTerminal from "../../../../terminal/zexi.terminal";
import styler from "../../../../terminal/styling/styler";
import CommandContext from "./context/cmd.context";
import OptionData from "../option/option.data";
import CLIOption from "../option/option";
import AppRunnerContext from "./context/runner.ctx";
import { normalizeName } from "../../utils/utils";
import { constructOptions, TokensParser } from "./helpers";
import { ZexiCommandSymbol, ZexiOptionPreservedNamesOverrideSymbol } from "../keys";
import type CLICommand from "../command/core/cli.command";
import type { CLIOptionToken } from "./types";
import type { CommandName, OptionID, OptionName } from "../../types/types";
import type { CommandContextData, CommandContextOptions, CommandMode } from "../command/types";

/**
 * Built-in help definition included when constructing each command's options.
 * The preserved-name override allows the framework to reserve `help` and `h`.
 */
const helpOption = new CLIOption({
    name: 'help',
    abbrev: 'h',
    dataType: 'boolean',
    defaultValue: false
}, ZexiOptionPreservedNamesOverrideSymbol);

/**
 * Resolves and executes CLI commands using incremental, command-aware parsing.
 *
 * Unlike the original runner, this implementation does not parse all options
 * before resolving the command path. It creates one token pointer over the raw
 * arguments, then parses options against each command as that command becomes
 * the current target. Parsed {@link OptionData} is accumulated in the runner
 * context while traversal proceeds.
 *
 * A parser stops after consuming the next ordinary token and exposes that token
 * as its pending word. The runner compares the word with the current command's
 * children; only a matched command word is added to the resolved path. A
 * non-delegating dynamic command collects ordinary tokens as dynamic arguments
 * while option parsing continues until `--`. Dynamic delegators leave command
 * words available for the delegated application's command tree.
 *
 * Execution order is application `onRun`, encountered-command `onSeen`
 * handlers, built-in help handling, then the final target's execution pipeline.
 * If the target delegates to another application, the same runner context and
 * token pointer are resumed against the delegated application's command tree.
 *
 * @module runner/app.runner
 * @since 1.0.0
 */
export class AppRunner {
    /**
     * Shared invocation state: raw argv, current application, command path,
     * accumulated options, post-`--` arguments, and the token pointer.
     */
    readonly #_context: AppRunnerContext;

    /**
     * Incremental parser sharing the pointer owned by {@link #_context}.
     *
     * The parser owns pending-word state; the context owns command-resolution
     * state. Both advance over the same raw argv token sequence.
     */
    readonly #_parser: TokensParser;

    /** Whether {@link run} is currently executing. */
    #_running = false

    /**
     * Creates a runner for a root application and snapshots the current argv.
     *
     * Only `process.argv.slice(2)` is treated as CLI input. Parsing is deferred
     * until command resolution, so each option is interpreted using the
     * definitions of the current command target.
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
     * Internal operations grouped by execution context, parsing, and
     * post-resolution handler execution.
     */
    /**
     * Command-path traversal and command-context snapshot construction.
     */
    readonly #_helpers = {
        context: {
            /**
             * Parses the current target's options and walks as far down its
             * static command tree as the pending words allow.
             *
             * `getContext` parses the root first. Every matched command word is
             * appended to `context.words`, then parsing resumes against the
             * matched target. Parsing for that target clears the consumed
             * pending word. Dynamic targets collect ordinary tokens as loose
             * arguments and continue parsing options until the breakpoint.
             * When delegation resumes with a pending word, the delegated root
             * context is created without parsing so that word can be matched
             * against the delegated command tree.
             *
             * The returned response contains the deepest matched target, its
             * execution context, and deferred `onSeen` calls in root-to-leaf
             * order. Each handler captures the context snapshot created when
             * its command was encountered.
             *
             * @returns Resolved target, execution context, and queued `onSeen`
             * handler invocations.
             */
            getExecContext: () => {
                const ctx = this.#_context;
                const response: {
                    target: CLICommand<CommandMode>;
                    context: CommandContext;
                    seenHandlers: (() => Promise<void>)[];
                } = {
                    target: ctx.currentApp,
                    context: this.#_parser.nextWord === undefined
                        ? this.#_helpers.context.getContext(ctx.currentApp)
                        : this.#_helpers.context.createContext(
                            ctx.currentApp,
                            ctx.words,
                            new Map(ctx.options),
                        ),
                    seenHandlers: []
                };

                const rootTarget = response.target;
                const rootContext = response.context;
                response.seenHandlers.push(() => rootTarget.handleSeen(rootContext, ZexiCommandSymbol));

                while (this.#_parser.nextWord !== undefined) {
                    const word = this.#_parser.nextWord;

                    const name = normalizeName<CommandName>(word);
                    const match = response.target.commands?.find([name]);

                    if (!match) { break; }

                    ctx.words.push(word);
                    response.target = match;
                    response.context = this.#_helpers.context.getContext(match);

                    const seenTarget = response.target;
                    const seenContext = response.context;
                    response.seenHandlers.push(() => seenTarget.handleSeen(seenContext, ZexiCommandSymbol));

                    if (response.target.mode === 'dynamic') { break; }
                }

                return response;
            },

            /**
             * Builds a {@link CommandContext} snapshot for a target.
             *
             * Static commands receive the accumulated post-`--` arguments as
             * positional input. Dynamic commands also receive the ordinary
             * tokens collected by their `parseFor` call as loose input. Tokens
             * after `--` remain positional and are not parsed as options.
             *
             * The method copies the supplied path and option map so later
             * traversal cannot mutate an already-created command context.
             *
             * @param target Command receiving the context.
             * @param path Command words resolved so far.
             * @param options Accumulated option data at this traversal point.
             * @param dynamicArgs Ordinary tokens collected for a dynamic target.
             * @returns A command context snapshot.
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
             * Parses input for a target, then creates that target's context.
             *
             * This is the boundary between command traversal and option
             * construction: the parser uses the target's option definitions,
             * the resulting typed options are accumulated in the runner
             * context, and both dynamic and post-break arguments are included
             * in the context snapshot. The dynamic argument list comes from
             * this parse result; it is not accumulated on
             * {@link AppRunnerContext}.
             *
             * @param target Command whose definitions apply to the next tokens.
             * @returns A context snapshot for the target.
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
         * Target-aware token parsing and typed option construction.
         */
        parsing: {
            /**
             * Parses tokens using one command's option schema and merges the
             * resulting values into the invocation-wide option map.
             *
             * This method intentionally does not parse descendant options
             * before their commands are reached. It appends arguments
             * collected after `--` to the shared positional-argument list and
             * returns ordinary tokens collected after entering a dynamic
             * command.
             *
             * @param cmd Command whose definitions are used for this parse.
             * @returns Ordinary dynamic arguments collected by this parse.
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
             * Converts parser tokens into typed option data for one command.
             *
             * Unknown identifiers are warned about but do not prevent
             * construction. The built-in help option is recognized separately
             * from user-declared options. Defined values are coerced according
             * to the option data type; absent optional values use their default,
             * while missing required values and invalid coercions throw.
             *
             * @param cliOptions Tokens parsed for the current command.
             * @param target Command whose option definitions are applied.
             * @returns Typed option data to merge into the invocation context.
             * @throws When a negated value targets a non-boolean option, a
             * value cannot be coerced, or a required option is missing.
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
                            `${yellow(' - Parameters:')}    ${parameters}${yellow('.')}`,
                            `${yellow(` - Execution CMD:    ${target.cmdChain}`)}`,
                            ''
                        ].join('\n');

                        zexiTerminal.warn(message, { ansi: false });
                    }
                }

                // Construct options
                {
                    for (const optionDef of [...target.options.list(), helpOption]) {
                        const nameId = optionDef.name in inputOptions ? optionDef.name : null;
                        const abbrevId = optionDef.abbrev && optionDef.abbrev in inputOptions ? optionDef.abbrev : null;
                        
                        const identifier = nameId || abbrevId;

                        const value = (() => {
                            if (identifier) {
                                const inputOption = inputOptions[identifier];

                                if (inputOption.negated && optionDef.dataType !== 'boolean') {
                                    throw new Error(`Negated option "--no-${optionDef.name}" can only be used with a boolean option in command "${target.name}"`);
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
                                            throw new Error(`Invalid boolean value "${inputValue}" for option "${optionDef.name}" in command "${target.name}"`);
                                        }
                                    }

                                    case 'number': {
                                        if (typeof inputValue === 'number') { return inputValue; }

                                        const parsed = Number(inputValue);
                                        if (Number.isNaN(parsed)) {
                                            throw new Error(`Invalid number value "${inputValue}" for option "${optionDef.name}" in command "${target.name}"`);
                                        }

                                        return parsed;
                                    }

                                    case 'date': {
                                        const value = new Date(inputValue as string);
                                        if (isNaN(value.getTime())) {
                                            throw new Error(`Invalid date value "${inputValue}" for option "${optionDef.name}" in command "${target.name}"`);
                                        }

                                        return value;
                                    }
                                }
                            } else {
                                if (optionDef.required) {
                                    throw new Error(`Option "${optionDef.name}" is required in command "${target.name}"`);
                                }

                                return optionDef.defaultValue;
                            }
                        })();

                        options.push(new OptionData(optionDef, value));
                    }
                }

                return options;
            }
        },

        /**
         * Invokes `onSeen` handlers sequentially in command-path order.
         *
         * Handler failures are intentionally swallowed so one observer cannot
         * prevent later observers or the selected command from executing.
         *
         * @param promises Deferred handler invocations collected during path
         * resolution.
         * @returns A promise that resolves after every handler has been
         * attempted.
         */
        runSeenHandlers: async (promises: (() => Promise<void>)[]) => {
            for (const p of promises) {
                try {
                    await p();
                } catch (error) {
                    // Ignore
                }
            }
        },

        /**
         * Formats the warning severity label used for unknown options.
         *
         * @param s Text to color.
         * @returns The text wrapped in the terminal's yellow style.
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
     */
    get running() {
        return this.#_running;
    }

    /**
     * Resolves and executes one CLI invocation.
     *
     * The pipeline builds the execution context, calls the current
     * application's `onRun` handler, runs encountered-command `onSeen`
     * handlers, handles built-in help for non-delegating targets, and executes
     * the final command. A delegating target pushes its destination application
     * onto the shared context and recursively resumes execution against it.
     *
     * The returned value is the result of the final target's execution;
     * handling built-in help short-circuits execution and resolves to
     * `undefined`. The running flag is reset even if parsing, an application
     * handler, or command execution throws.
     *
     * @returns The value returned by the executed command.
     * @throws Errors propagated from option parsing, application handlers, or
     * command execution.
     * @since 1.0.0
     */
    async run(): Promise<unknown> {
        try {
            this.#_running = true;
            const { target, context, seenHandlers } = this.#_helpers.context.getExecContext();

            // #1: Run the main app's onRun
            await this.#_context.currentApp.onRun?.({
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
            });

            // #2: Run the seen handlers
            await this.#_helpers.runSeenHandlers(seenHandlers);

            // #3: Run the execution pipeline
            const hasDelegation = target.delegation.assigned;
            if (!hasDelegation) {
                // Check if the help option was used
                if (context.options.has('help')) {
                    const needsHelp = context.options.get('help') as boolean;
                    if (needsHelp) {
                        zexiTerminal.info(target.help, { ansi: false });
                        return;
                    }
                }
            }

            // Execute target command
            const execRes = await target.execute(context, ZexiCommandSymbol);

            if (hasDelegation) {
                const app = target.delegation.target!;
                const cmd = app._internal.accessCMD(ZexiCommandSymbol)!
                this.#_context.delegateTo(cmd);

                return await this.run();
            } else {
                return await execRes;
            }
        } finally {
            this.#_running = false;
        }
    }
}

export default AppRunner;