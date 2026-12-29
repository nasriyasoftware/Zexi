import zexi from "@/zexi";
import CLICommand from "@/core/cli/kernal/assets/commands/core/assets/cli.command";
import { ZexiCLICommand } from "@/core/cli/kernal/assets/commands";
import { ZexiCommandSymbol } from "@/core/cli/kernal/assets/keys";
import type { CommandName, OptionName } from "@/core/cli/kernal/types/types";
import type CommandContext from "@/core/cli/kernal/assets/runner/context/cmd.context";

function createCommand(name: string, isDynamic = false) {
    const entry = zexi.cli.createCommand(name, { isDynamic });
    const command = ZexiCLICommand.accessCMD(entry, ZexiCommandSymbol)!;

    return { entry, command };
}

function createApp(name: string) {
    const entry = zexi.cli.createApp(name);
    const command = ZexiCLICommand.accessCMD(entry, ZexiCommandSymbol)!;

    return { entry, command };
}

describe("CLICommand", () => {
    describe("Construction", () => {
        it("creates a static command by default", () => {
            const { command } = createCommand("build");

            expect(command.name).toBe("build" as CommandName);
            expect(command.mode).toBe("static");
        });

        it("creates a dynamic command when requested", () => {
            const { command } = createCommand("build", true);

            expect(command.name).toBe("build" as CommandName);
            expect(command.mode).toBe("dynamic");
        });

        it("normalizes the command name", () => {
            const { command } = createCommand("Build-Command");

            expect(command.name).toBe("build-command" as CommandName);
        });

        it("initializes without an owner", () => {
            const { command } = createCommand("build");

            expect(command.owner).toBeNull();
        });

        it("initializes with an empty alias collection", () => {
            const { command } = createCommand("build");

            expect(command.aliases).toEqual([]);
        });

        it("initializes without a description", () => {
            const { command } = createCommand("build");

            expect(command.description).toBeUndefined();
        });
    });

    describe("Mode", () => {
        it("static commands have a command manager", () => {
            const { command } = createCommand("build");

            expect(command.commands).toBeDefined();
        });

        it("dynamic commands do not have a command manager", () => {
            const { command } = createCommand("build", true);

            expect(command.commands).toBeUndefined();
        });

        it("static commands have an option manager", () => {
            const { command } = createCommand("build");

            expect(command.options).toBeDefined();
        });

        it("dynamic commands have an option manager", () => {
            const { command } = createCommand("build", true);

            expect(command.options).toBeDefined();
        });
    });

    describe("Aliases", () => {
        it("registers a single alias", () => {
            const { entry, command } = createCommand("build");

            entry.aliases("b");

            expect(command.aliases).toContain("b" as CommandName);
        });

        it("registers multiple aliases", () => {
            const { entry, command } = createCommand("build");

            entry.aliases(["b", "compile", "make"]);

            expect(command.aliases).toEqual(["b", "compile", "make"] as CommandName[]);
        });

        it("does not duplicate an alias", () => {
            const { entry, command } = createCommand("build");

            entry.aliases(["b", "b"]);

            expect(command.aliases.filter(alias => alias === "b")).toHaveLength(1);
        });

        it("does not modify the canonical command name", () => {
            const { entry, command } = createCommand("build");

            entry.aliases(["b", "compile"]);

            expect(command.name).toBe("build" as CommandName);
        });
    });

    describe("Description", () => {
        it("sets the command description", () => {
            const { entry, command } = createCommand("build");

            entry.description("Build the project");

            expect(command.description).toBe("Build the project");
        });
    });

    describe("Ownership", () => {
        it("assigns the owner when a command is attached", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(child.command.owner).toBe(parent.command);
        });

        it("does not assign an owner before attachment", () => {
            const child = createCommand("build");

            expect(child.command.owner).toBeNull();
        });

        it("preserves the owner after attachment", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(child.command.owner).toBe(parent.command);
        });
    });

    describe("Subcommands", () => {
        it("registers a child command", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(parent.command.commands!.data.has("build")).toBe(true);
        });

        it("stores the underlying CLICommand instance", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(parent.command.commands!.data.get("build")).toBe(child.command);
        });

        it("preserves child insertion order", () => {
            const parent = createApp("parent");
            const first = createCommand("first");
            const second = createCommand("second");
            const third = createCommand("third");

            parent.entry.command(first.entry);
            parent.entry.command(second.entry);
            parent.entry.command(third.entry);

            expect(Array.from(parent.command.commands!.data.keys())).toEqual([
                "first",
                "second",
                "third"
            ]);
        });

        it("rejects duplicate child names", () => {
            const parent = createApp("parent");
            const first = createCommand("build");
            const second = createCommand("build");

            parent.entry.command(first.entry);

            expect(() => parent.entry.command(second.entry)).toThrow(
                /already registered/
            );
        });

        it("rejects a child whose alias conflicts with an existing child", () => {
            const parent = createApp("parent");
            const first = createCommand("build");
            const second = createCommand("compile");

            first.entry.aliases("c");
            second.entry.aliases("build");

            parent.entry.command(first.entry);

            expect(() => parent.entry.command(second.entry)).toThrow(
                /already registered/
            );
        });

        it("rejects attaching a command that is already attached", () => {
            const firstParent = createApp("first");
            const secondParent = createApp("second");
            const child = createCommand("build");

            firstParent.entry.command(child.entry);

            expect(() => secondParent.entry.command(child.entry)).toThrow();
        });

        it("does not register a child when attachment fails", () => {
            const parent = createApp("parent");
            const first = createCommand("build");
            const second = createCommand("build");

            parent.entry.command(first.entry);

            expect(() => parent.entry.command(second.entry)).toThrow();

            expect(parent.command.commands!.data.size).toBe(1);
            expect(parent.command.commands!.data.get("build")).toBe(first.command);
        });
    });

    describe("Command Lookup", () => {
        it("finds a child by its canonical name", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(parent.command.commands!.find(["build" as CommandName])).toBe(child.command);
        });

        it("finds a child by its alias", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            child.entry.aliases("b");
            parent.entry.command(child.entry);

            expect(parent.command.commands!.find(["b" as CommandName])).toBe(child.command);
        });

        it("returns null when no child matches", () => {
            const parent = createApp("parent");

            expect(parent.command.commands!.find(["missing" as CommandName])).toBeNull();
        });

        it("returns null for an empty lookup", () => {
            const parent = createApp("parent");

            expect(parent.command.commands!.find([])).toBeNull();
        });

        it("resolves the first matching child by registration order", () => {
            const parent = createApp("parent");
            const first = createCommand("first");
            const second = createCommand("second");

            first.entry.aliases("f");
            second.entry.aliases("s");

            parent.entry.command(first.entry);
            parent.entry.command(second.entry);

            expect(
                parent.command.commands!.find(["s", "f"] as CommandName[])
            ).toBe(first.command);
        });
    });

    describe("Options", () => {
        it("registers an option", () => {
            const { entry, command } = createCommand("build");

            entry.option({
                name: "verbose",
                abbrev: "v",
                dataType: "boolean"
            });

            expect(command.options.list()).toHaveLength(1);
            expect(command.options.list()[0].name).toBe("verbose" as OptionName);
        });

        it("registers multiple options", () => {
            const { entry, command } = createCommand("build");

            entry.option([
                {
                    name: "verbose",
                    abbrev: "v",
                    dataType: "boolean"
                },
                {
                    name: "output",
                    abbrev: "o",
                    dataType: "string"
                }
            ]);

            expect(command.options.list()).toHaveLength(2);
        });

        it("preserves option insertion order", () => {
            const { entry, command } = createCommand("build");

            entry.option([
                { name: "verbose", dataType: "boolean" },
                { name: "output", dataType: "string" },
                { name: "count", dataType: "number" }
            ]);

            expect(command.options.list().map(option => option.name)).toEqual([
                "verbose",
                "output",
                "count"
            ] as OptionName[]);
        });

        it("rejects duplicate option names", () => {
            const { entry } = createCommand("build");

            expect(() => entry.option([
                { name: "verbose", dataType: "boolean" },
                { name: "verbose", dataType: "string" }
            ])).toThrow(/already exists/);
        });

        it("rejects conflicting option abbreviations", () => {
            const { entry } = createCommand("build");

            expect(() => entry.option([
                { name: "verbose", abbrev: "v", dataType: "boolean" },
                { name: "version", abbrev: "v", dataType: "boolean" }
            ])).toThrow(/already exists/);
        });

        it("does not register a conflicting option", () => {
            const { entry, command } = createCommand("build");

            entry.option({ name: "verbose", abbrev: "v", dataType: "boolean" });

            expect(() => entry.option({
                name: "version",
                abbrev: "v",
                dataType: "boolean"
            })).toThrow();

            expect(command.options.list()).toHaveLength(1);
        });

        it("finds an option by its full name", () => {
            const { entry, command } = createCommand("build");

            entry.option({
                name: "verbose",
                abbrev: "v",
                dataType: "boolean"
            });

            expect(command.options.find(["verbose" as OptionName])).toBe(
                command.options.list()[0]
            );
        });

        it("finds an option by its abbreviation", () => {
            const { entry, command } = createCommand("build");

            entry.option({
                name: "verbose",
                abbrev: "v",
                dataType: "boolean"
            });

            expect(command.options.find(["v" as OptionName])).toBe(
                command.options.list()[0]
            );
        });
    });

    describe("Handlers", () => {
        it("registers an action handler", () => {
            const { entry, command } = createCommand("build");
            const handler = () => { };

            entry.action(handler);

            const handlers = CLICommand.getHandlers(command, ZexiCommandSymbol);

            expect(handlers.onAction).toBe(handler);
        });

        it("registers an onSeen handler", () => {
            const { entry, command } = createCommand("build");
            const handler = () => { };

            entry.onSeen(handler);

            const handlers = CLICommand.getHandlers(command, ZexiCommandSymbol);

            expect(handlers.onSeen).toBe(handler);
        });

        it("registers an onRun handler on an app", () => {
            const { entry, command } = createApp("app");
            const handler = () => { };

            entry.onRun(handler);

            expect(command.onRun).toBe(handler);
        });

        it("does not expose an onRun handler for a non-root command", () => {
            const parent = createApp("parent");
            const child = createCommand("child");

            parent.entry.command(child.entry);

            expect(child.command.onRun).toBeUndefined();
        });

        it("registers middleware", () => {
            const { entry, command } = createCommand("build");
            const middleware = () => { };

            entry.use(middleware);

            const handlers = CLICommand.getHandlers(command, ZexiCommandSymbol);

            expect(handlers.middlewares).toContain(middleware);
        });

        it("preserves middleware registration order", () => {
            const { entry, command } = createCommand("build");
            const first = () => { };
            const second = () => { };
            const third = () => { };

            entry.use(first);
            entry.use(second);
            entry.use(third);

            const handlers = CLICommand.getHandlers(command, ZexiCommandSymbol);

            expect(handlers.middlewares).toEqual([first, second, third]);
        });

        it("rejects handler inspection without the internal authorization symbol", () => {
            const { command } = createCommand("build");

            expect(() => {
                CLICommand.getHandlers(command, Symbol("unauthorized"));
            }).toThrow(/Access Denied/);
        });

        it("returns a copy of the middleware collection", () => {
            const { entry, command } = createCommand("build");
            const first = () => { };
            const second = () => { };

            entry.use(first);

            const handlers = CLICommand.getHandlers(command, ZexiCommandSymbol);

            handlers.middlewares.push(second);

            const actual = CLICommand.getHandlers(command, ZexiCommandSymbol);

            expect(actual.middlewares).toEqual([first]);
            expect(actual.middlewares).not.toContain(second);
        });

        it("executes the registered onSeen handler with the command context", async () => {
            const { entry, command } = createCommand("build");
            const handler = mock();

            entry.onSeen(handler);

            const context = {} as CommandContext;

            await command.handleSeen(context, ZexiCommandSymbol);

            expect(handler).toHaveBeenCalledTimes(1);
            expect(handler).toHaveBeenCalledWith(context);
        });
    });

    describe("Command Chain", () => {
        it("returns the root command name", () => {
            const { command } = createApp("parent");

            expect(command.cmdChain).toContain("parent");
        });

        it("includes the parent command name", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(child.command.cmdChain).toContain("parent");
            expect(child.command.cmdChain).toContain("build");
        });

        it("includes nested command names in order", () => {
            const root = createApp("root");
            const parent = createCommand("parent");
            const child = createCommand("child");

            parent.entry.command(child.entry);
            root.entry.command(parent.entry);

            const chain = child.command.cmdChain;

            expect(chain.indexOf("root")).toBeLessThan(chain.indexOf("parent"));
            expect(chain.indexOf("parent")).toBeLessThan(chain.indexOf("child"));
        });
    });

    describe("Help", () => {
        it("returns a string", () => {
            const { command } = createApp("app");

            expect(typeof command.help).toBe("string");
        });

        it("includes the command name", () => {
            const { command } = createApp("app");

            expect(command.help).toContain("app");
        });

        it("includes the command description when configured", () => {
            const { entry, command } = createApp("app");

            entry.description("An example application");

            expect(command.help).toContain("An example application");
        });

        it("includes registered aliases", () => {
            const { entry, command } = createCommand("build");

            entry.aliases(["b", "compile"]);

            expect(command.help).toContain("b");
            expect(command.help).toContain("compile");
        });

        it("includes registered options", () => {
            const { entry, command } = createCommand("build");

            entry.option({
                name: "verbose",
                abbrev: "v",
                dataType: "boolean"
            });

            expect(command.help).toContain("--verbose");
            expect(command.help).toContain("-v");
        });

        it("renders optional option values with square brackets", () => {
            const { entry, command } = createCommand("build");

            entry.option({
                name: "output",
                dataType: "string",
                required: false
            });

            expect(command.help).toContain("--output [string]");
        });

        it("includes registered subcommands", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(parent.command.help).toContain("build");
        });

        it("includes usage for a command with an action", () => {
            const { entry, command } = createCommand("build");

            entry.action(() => { });

            expect(command.help).toContain("Usage:");
        });

        it("includes subcommand usage for a static command with children", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(parent.command.help).toContain("[subcommand]");
        });
    });

    describe("Proxiation", () => {
        it("starts with proxiation disabled", () => {
            const { command } = createCommand("build");

            expect(command.proxiation.enabled).toBe(false);
        });

        it("attaches a delegator proxy and assigns ownership", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const proxy = zexi.cli.createProxy(target.entry);

            parent.entry.proxy(proxy);

            expect(target.command.owner).toBe(parent.command);
            expect(target.command.proxiation.type).toBe("delegator");
        });

        it("exposes a delegator target as a visible child", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const proxy = zexi.cli.createProxy(target.entry);

            parent.entry.proxy(proxy);

            expect(
                parent.command.commands!.visibleChildren
                    .some(({ cmd }) => cmd === target.command)
            ).toBe(true);
        });

        it("attaches a dispatcher proxy and exposes its children", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);

            const proxy = zexi.cli.createProxy(target.entry, "dispatcher");

            parent.entry.proxy(proxy);

            expect(target.command.proxiation.type).toBe("dispatcher");
            expect(target.command.owner).toBe(parent.command);

            // The child's ownership remains with the target app.
            expect(child.command.owner).toBe(target.command);

            // The child is nevertheless exposed as a visible sibling.
            expect(
                parent.command.commands!.visibleChildren
                    .some(({ cmd }) => cmd === child.command)
            ).toBe(true);
        });

        it("does not expose a dispatcher target root as a visible child", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);

            const proxy = zexi.cli.createProxy(target.entry, "dispatcher");

            parent.entry.proxy(proxy);

            expect(
                parent.command.commands!.visibleChildren
                    .some(({ cmd }) => cmd === target.command)
            ).toBe(false);
        });

        it("resolves a dispatcher child through the parent command manager", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);

            const proxy = zexi.cli.createProxy(target.entry, "dispatcher");

            parent.entry.proxy(proxy);

            expect(parent.command.commands!.find(["build" as CommandName])).toBe(child.command);
        });

        it("does not include a dispatcher proxy target name in visible children", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);

            const proxy = zexi.cli.createProxy(target.entry, "dispatcher");

            parent.entry.proxy(proxy);

            const visibleNames = parent.command.commands!.visibleChildren
                .map(({ cmd }) => cmd.name);

            expect(visibleNames).not.toContain("target");
            expect(visibleNames).toContain("build" as CommandName);
        });

        it("preserves a delegator target's onRun handler after attachment", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const handler = () => { };

            target.entry.onRun(handler);

            const proxy = zexi.cli.createProxy(target.entry);

            parent.entry.proxy(proxy);

            expect(target.command.owner).toBe(parent.command);
            expect(target.command.proxiation.type).toBe("delegator");
            expect(target.command.onRun).toBe(handler);
        });
    });

    describe("Execution", () => {
        it("rejects external execution without the internal authorization symbol", () => {
            const { command } = createCommand("secure");

            expect(
                command.execute({} as CommandContext)
            ).rejects.toThrow('Unable to execute command "secure" directly');
        });

        it("executes an action handler", async () => {
            const { command } = createCommand("build");
            const handler = () => "executed";

            command.set.handler.onAction(handler);

            const result = await command.execute(
                {} as CommandContext,
                ZexiCommandSymbol
            );

            expect(result).toBe("executed");
        });

        it("returns the action handler result", async () => {
            const { command } = createCommand("build");

            command.set.handler.onAction(() => 42);

            const result = await command.execute(
                {} as CommandContext,
                ZexiCommandSymbol
            );

            expect(result).toBe(42);
        });

        it("supports asynchronous action handlers", async () => {
            const { command } = createCommand("build");

            command.set.handler.onAction(async () => "async result");

            const result = await command.execute(
                {} as CommandContext,
                ZexiCommandSymbol
            );

            expect(result).toBe("async result");
        });

        it("propagates action handler errors", () => {
            const { command } = createCommand("build");
            const error = new Error("Action failed");

            command.set.handler.onAction(() => {
                throw error;
            });

            expect(
                command.execute({} as CommandContext, ZexiCommandSymbol)
            ).rejects.toBe(error);
        });

        it("executes middleware in registration order before the action", async () => {
            const { entry, command } = createCommand("build");
            const events: string[] = [];

            entry.use(() => {
                events.push("middleware-1");
            });

            entry.use(() => {
                events.push("middleware-2");
            });

            entry.action(() => {
                events.push("action");
                return "done";
            });

            const result = await command.execute(
                {} as CommandContext,
                ZexiCommandSymbol
            );

            expect(events).toEqual([
                "middleware-1",
                "middleware-2",
                "action"
            ]);
            expect(result).toBe("done");
        });

        it("stops execution when middleware terminates the pipeline", async () => {
            const { entry, command } = createCommand("build");
            const events: string[] = [];

            entry.use((ctx, terminate) => {
                events.push("middleware-1");

                terminate({
                    ok: false,
                    reason: "user_error",
                    message: "Execution stopped"
                });
            });

            entry.use(() => {
                events.push("middleware-2");
            });

            entry.action(() => {
                events.push("action");
            });

            const result = await command.execute(
                {} as CommandContext,
                ZexiCommandSymbol
            );

            expect(events).toEqual(["middleware-1"]);
            expect(result).toBeUndefined();
        });

        it("returns undefined when no action or middleware exists", async () => {
            const { command } = createCommand("empty");

            const result = await command.execute(
                {} as CommandContext,
                ZexiCommandSymbol
            );

            expect(result).toBeUndefined();
        });
    });
});