import zexi from "@/zexi";
import CLICommand from "@/core/cli/kernal/assets/commands/core/assets/cli.command";
import { ZexiCLICommand } from "@/core/cli/kernal/assets/commands";
import { ZexiCommandSymbol } from "@/core/cli/kernal/assets/keys";
import type { CLIOptionParams } from "@/core/cli/kernal/assets/option/types";
import type { CommandName, OptionAbbrev, OptionName } from "@/core/cli/kernal/types/types";
import type { CLICommandHandler, CLICommandMiddlewareHandler } from "@/core/cli/kernal/assets/commands/core/types";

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

describe("ZexiCLICommand", () => {
    describe("Construction", () => {
        it("creates a command with the supplied name", () => {
            const { entry, command } = createCommand("build");

            expect(entry.name).toBe("build");
            expect(command.name).toBe("build" as CommandName);
        });

        it("creates static commands by default", () => {
            const { command } = createCommand("build");

            expect(command.mode).toBe("static");
        });

        it("creates dynamic commands when requested", () => {
            const { command } = createCommand("execute", true);

            expect(command.mode).toBe("dynamic");
        });

        it("creates independent command instances", () => {
            const first = createCommand("build");
            const second = createCommand("build");

            expect(first.entry).not.toBe(second.entry);
            expect(first.command).not.toBe(second.command);
        });
    });

    describe("Description", () => {
        it("sets the command description", () => {
            const { entry, command } = createCommand("build");

            const result = entry.description("Build the project");

            expect(command.description).toBe("Build the project");
            expect(result).toBe(entry);
        });

        it("replaces the existing description", () => {
            const { entry, command } = createCommand("build");

            entry.description("Build the project");
            entry.description("Compile the project");

            expect(command.description).toBe("Compile the project");
        });

        it("clears the description with undefined", () => {
            const { entry, command } = createCommand("build");

            entry.description("Build the project");
            entry.description(undefined);

            expect(command.description).toBeUndefined();
        });

        it("clears the description with null", () => {
            const { entry, command } = createCommand("build");

            entry.description("Build the project");
            entry.description(null);

            expect(command.description).toBeUndefined();
        });

        it("rejects an empty description", () => {
            const { entry, command } = createCommand("build");

            expect(() => {
                entry.description("");
            }).toThrow("Expected description to be a non-empty string, but it was empty");

            expect(command.description).toBeUndefined();
        });

        it("rejects a whitespace-only description", () => {
            const { entry, command } = createCommand("build");

            expect(() => {
                entry.description("   ");
            }).toThrow("Expected description to be a non-empty string, but it was empty");

            expect(command.description).toBeUndefined();
        });

        it("trims the description", () => {
            const { entry, command } = createCommand("build");

            entry.description("  Build the project  ");

            expect(command.description).toBe("Build the project");
        });

        it("returns the same command instance for fluent configuration", () => {
            const { entry } = createCommand("build");

            expect(entry.description("Build the project")).toBe(entry);
        });
    });

    describe("Aliases", () => {
        it("sets a single alias", () => {
            const { entry, command } = createCommand("build");

            const result = entry.aliases("b");

            expect(command.aliases).toEqual(["b"] as CommandName[]);
            expect(result).toBe(entry);
        });

        it("sets multiple aliases", () => {
            const { entry, command } = createCommand("build");

            entry.aliases(["b", "compile"]);

            expect(command.aliases).toEqual(["b", "compile"] as CommandName[]);
        });

        it("replaces previously configured aliases", () => {
            const { entry, command } = createCommand("build");

            entry.aliases(["b", "compile"]);
            entry.aliases(["make"]);

            expect(command.aliases).toEqual(["make"] as CommandName[]);
        });

        it("clears aliases with an empty array", () => {
            const { entry, command } = createCommand("build");

            entry.aliases(["b", "compile"]);
            entry.aliases([]);

            expect(command.aliases).toEqual([] as CommandName[]);
        });

        it("returns the same command instance for fluent configuration", () => {
            const { entry } = createCommand("build");

            expect(entry.aliases(["b", "compile"])).toBe(entry);
        });
    });

    describe("Options", () => {
        const verboseOption: CLIOptionParams<"boolean"> = {
            name: "verbose",
            abbrev: "v",
            dataType: "boolean"
        };

        const forceOption: CLIOptionParams<"boolean"> = {
            name: "force",
            abbrev: "f",
            dataType: "boolean"
        };

        it("adds a single option", () => {
            const { entry, command } = createCommand("build");

            const result = entry.option(verboseOption);
            const option = command.options.find(["verbose", "v"] as OptionName[]);

            expect(option).not.toBeNull();
            expect(option?.name).toBe("verbose" as OptionName);
            expect(option?.abbrev).toBe("v" as OptionAbbrev);
            expect(result).toBe(entry);
        });

        it("adds multiple options", () => {
            const { entry, command } = createCommand("build");

            entry.option([verboseOption, forceOption]);

            expect(command.options.find(["verbose"] as OptionName[])?.name).toBe("verbose" as OptionName);
            expect(command.options.find(["force"] as OptionName[])?.name).toBe("force" as OptionName);
        });

        it("rejects an option whose name conflicts with an existing option", () => {
            const { entry, command } = createCommand("build");

            entry.option(verboseOption);

            expect(() => {
                entry.option({
                    name: "verbose",
                    abbrev: "x",
                    dataType: "boolean"
                });
            }).toThrow(/already exists/);

            expect(command.options.find(["verbose", "v"] as OptionName[])?.name).toBe("verbose" as OptionName);
        });

        it("rejects an option whose abbreviation conflicts with an existing option", () => {
            const { entry, command } = createCommand("build");

            entry.option(verboseOption);

            expect(() => {
                entry.option({
                    name: "quiet",
                    abbrev: "v",
                    dataType: "boolean"
                });
            }).toThrow(/already exists/);

            expect(command.options.find(["quiet", "v"] as OptionName[])?.name).toBe("verbose" as OptionName);
        });

        it("does not add earlier options in a batch when a later option conflicts with an existing option", () => {
            const { entry, command } = createCommand("build");

            entry.option(verboseOption);

            expect(() => {
                entry.option([
                    forceOption,
                    {
                        name: "verbose",
                        abbrev: "x",
                        dataType: "boolean"
                    }
                ]);
            }).toThrow(/already exists/);

            expect(command.options.find(["force", "f"] as OptionName[])).toBeNull();
            expect(command.options.find(["verbose", "v"] as OptionName[])?.name).toBe("verbose" as OptionName);
        });

        it("returns the same command instance for fluent configuration", () => {
            const { entry } = createCommand("build");

            expect(entry.option(verboseOption)).toBe(entry);
        });
    });

    describe("Subcommands", () => {
        it("attaches a subcommand", () => {
            const parent = createCommand("parent");
            const child = createCommand("build");

            const result = parent.entry.command(child.entry);

            expect(parent.command.commands!.find(["build" as CommandName])).toBe(child.command);
            expect(child.command.owner).toBe(parent.command);
            expect(result).toBe(parent.entry);
        });

        it("attaches multiple subcommands through chained calls", () => {
            const parent = createCommand("parent");
            const build = createCommand("build");
            const clean = createCommand("clean");

            parent.entry
                .command(build.entry)
                .command(clean.entry);

            expect(parent.command.commands!.find(["build" as CommandName])).toBe(build.command);
            expect(parent.command.commands!.find(["clean" as CommandName])).toBe(clean.command);
            expect(build.command.owner).toBe(parent.command);
            expect(clean.command.owner).toBe(parent.command);
        });

        it("rejects attaching a subcommand to a dynamic command", () => {
            const parent = createCommand("parent", true);
            const child = createCommand("build");

            expect(() => {
                parent.entry.command(child.entry);
            }).toThrow("Cannot add commands to a dynamic command");

            expect(child.command.owner).toBeNull();
        });

        it("rejects attaching a duplicate subcommand", () => {
            const parent = createCommand("parent");
            const first = createCommand("build");
            const second = createCommand("build");

            parent.entry.command(first.entry);

            expect(() => {
                parent.entry.command(second.entry);
            }).toThrow(/already registered/);

            expect(first.command.owner).toBe(parent.command);
            expect(second.command.owner).toBeNull();
        });

        it("rejects attaching a command that already belongs to another parent", () => {
            const firstParent = createCommand("first");
            const secondParent = createCommand("second");
            const child = createCommand("build");

            firstParent.entry.command(child.entry);

            expect(() => {
                secondParent.entry.command(child.entry);
            }).toThrow(/already attached/);

            expect(child.command.owner).toBe(firstParent.command);
            expect(secondParent.command.commands!.visibleChildren).toEqual([]);
        });

        it("rejects attaching an application as a subcommand", () => {
            const parent = createCommand("parent");
            const app = createApp("target");

            expect(() => {
                parent.entry.command(app.entry as unknown as typeof parent.entry);
            }).toThrow(TypeError);

            expect(parent.command.commands!.visibleChildren).toEqual([]);
        });

        it("returns the same command instance for fluent configuration", () => {
            const parent = createCommand("parent");
            const child = createCommand("build");

            expect(parent.entry.command(child.entry)).toBe(parent.entry);
        });
    });

    describe("Proxies", () => {
        it("attaches a proxy to another application", () => {
            const parent = createCommand("parent");
            const target = createApp("target");
            const child = createCommand("build");
            const proxy = zexi.cli.createProxy(target.entry, "dispatcher");

            target.entry.command(child.entry);

            const result = parent.entry.proxy(proxy);

            expect(parent.command.commands!.find(["build" as CommandName])).toBe(child.command);
            expect(result).toBe(parent.entry);
        });

        it("rejects attaching a value that is not a proxy", () => {
            const parent = createCommand("parent");

            expect(() => {
                parent.entry.proxy({} as Parameters<typeof parent.entry.proxy>[0]);
            }).toThrow(TypeError);

            expect(parent.command.commands!.visibleChildren).toEqual([]);
        });

        it("rejects attaching a proxy to a dynamic command", () => {
            const parent = createCommand("parent", true);
            const target = createApp("target");
            const proxy = zexi.cli.createProxy(target.entry, "dispatcher");

            expect(parent.command.commands).toBeUndefined();

            expect(() => {
                parent.entry.proxy(proxy);
            }).toThrow("Cannot add commands to a dynamic command");

            expect(parent.command.commands).toBeUndefined();
        });

        it("returns the same command instance for fluent configuration", () => {
            const parent = createCommand("parent");
            const target = createApp("target");
            const proxy = zexi.cli.createProxy(target.entry, "dispatcher");

            expect(parent.entry.proxy(proxy)).toBe(parent.entry);
        });
    });

    describe("onSeen", () => {
        it("registers an onSeen handler", () => {
            const { entry } = createCommand("build");
            const handler = mock(() => { }) as CLICommandHandler;

            expect(() => entry.onSeen(handler)).not.toThrow();
        });

        it("accepts multiple onSeen handlers", () => {
            const { entry } = createCommand("build");
            const first = mock(() => { }) as CLICommandHandler;
            const second = mock(() => { }) as CLICommandHandler;

            expect(() => {
                entry.onSeen(first);
                entry.onSeen(second);
            }).not.toThrow();
        });

        it("returns the same command instance", () => {
            const { entry } = createCommand("build");
            const handler = mock(() => { }) as CLICommandHandler;

            expect(entry.onSeen(handler)).toBe(entry);
        });
    });

    describe("Middleware", () => {
        it("registers middleware through use()", () => {
            const { entry } = createCommand("build");
            const middleware = mock(() => { }) as CLICommandMiddlewareHandler;

            expect(() => entry.use(middleware)).not.toThrow();
        });

        it("registers middleware through middleware()", () => {
            const { entry } = createCommand("build");
            const middleware = mock(() => { }) as CLICommandMiddlewareHandler;

            expect(() => entry.middleware(middleware)).not.toThrow();
        });

        it("allows multiple middleware registrations", () => {
            const { entry } = createCommand("build");
            const first = mock(() => { }) as CLICommandMiddlewareHandler;
            const second = mock(() => { }) as CLICommandMiddlewareHandler;

            expect(() => {
                entry.use(first);
                entry.middleware(second);
            }).not.toThrow();
        });

        it("returns the same command instance from use()", () => {
            const { entry } = createCommand("build");
            const middleware = mock(() => { }) as CLICommandMiddlewareHandler;

            expect(entry.use(middleware)).toBe(entry);
        });

        it("returns the same command instance from middleware()", () => {
            const { entry } = createCommand("build");
            const middleware = mock(() => { }) as CLICommandMiddlewareHandler;

            expect(entry.middleware(middleware)).toBe(entry);
        });
    });

    describe("Action", () => {
        it("registers an action handler", () => {
            const { entry, command } = createCommand("build");
            const handler = mock(() => { }) as CLICommandHandler;

            const result = entry.action(handler);
            const handlers = CLICommand.getHandlers(command, ZexiCommandSymbol);

            expect(handlers.onAction).toBe(handler);
            expect(result).toBe(entry);
        });

        it("replaces the previously registered action handler", () => {
            const { entry, command } = createCommand("build");
            const first = mock(() => { });
            const second = mock(() => { });

            entry.action(first as CLICommandHandler);
            entry.action(second as CLICommandHandler);

            const handlers = CLICommand.getHandlers(command, ZexiCommandSymbol);

            expect(handlers.onAction).toBe(second);
        });

        it("returns the same command instance for fluent configuration", () => {
            const { entry } = createCommand("build");
            const handler = mock(() => { }) as CLICommandHandler;

            expect(entry.action(handler)).toBe(entry);
        });
    });

    describe("Authorized Access", () => {
        it("returns the underlying command with the correct authorization symbol", () => {
            const { entry, command } = createCommand("build");

            expect(ZexiCLICommand.accessCMD(entry, ZexiCommandSymbol)).toBe(command);
        });

        it("returns null when the authorization symbol is incorrect", () => {
            const { entry } = createCommand("build");

            expect(ZexiCLICommand.accessCMD(entry, Symbol("other"))).toBeNull();
        });

        it("returns null when no authorization symbol is supplied", () => {
            const { entry } = createCommand("build");

            expect(ZexiCLICommand.accessCMD(entry)).toBeNull();
        });
    });

    describe("Finalization", () => {
        it("does not finalize a command without authorization", () => {
            const { entry } = createCommand("build");

            ZexiCLICommand.finalize(entry);

            expect(ZexiCLICommand.isFinalized(entry)).toBe(false);
        });

        it("finalizes a command with the correct authorization symbol", () => {
            const { entry } = createCommand("build");

            ZexiCLICommand.finalize(entry, ZexiCommandSymbol);

            expect(ZexiCLICommand.isFinalized(entry)).toBe(true);
        });

        it("reports an unfinalized command", () => {
            const { entry } = createCommand("build");

            expect(ZexiCLICommand.isFinalized(entry)).toBe(false);
        });

        it("rejects finalizing an already finalized command", () => {
            const { entry } = createCommand("build");

            ZexiCLICommand.finalize(entry, ZexiCommandSymbol);

            expect(() => {
                ZexiCLICommand.finalize(entry, ZexiCommandSymbol);
            }).toThrow('Command "build" has already been finalized');

            expect(ZexiCLICommand.isFinalized(entry)).toBe(true);
        });

        it("prevents description changes after finalization", () => {
            const { entry, command } = createCommand("build");

            entry.description("Original description");
            ZexiCLICommand.finalize(entry, ZexiCommandSymbol);

            expect(() => {
                entry.description("Updated description");
            }).toThrow("Cannot modify a finalized command");

            expect(command.description).toBe("Original description");
        });

        it("prevents alias changes after finalization", () => {
            const { entry, command } = createCommand("build");

            entry.aliases(["b"]);
            ZexiCLICommand.finalize(entry, ZexiCommandSymbol);

            expect(() => {
                entry.aliases(["compile"]);
            }).toThrow("Cannot modify a finalized command");

            expect(command.aliases).toEqual(["b"] as CommandName[]);
        });

        it("prevents option registration after finalization", () => {
            const { entry, command } = createCommand("build");

            ZexiCLICommand.finalize(entry, ZexiCommandSymbol);

            expect(() => {
                entry.option({
                    name: "verbose",
                    abbrev: "v",
                    dataType: "boolean"
                });
            }).toThrow("Cannot modify a finalized command");

            expect(command.options.find(["verbose", "v"] as OptionName[])).toBeNull();
        });

        it("prevents subcommand registration after finalization", () => {
            const parent = createCommand("parent");
            const child = createCommand("build");

            ZexiCLICommand.finalize(parent.entry, ZexiCommandSymbol);

            expect(() => {
                parent.entry.command(child.entry);
            }).toThrow("Cannot modify a finalized command");

            expect(child.command.owner).toBeNull();
            expect(parent.command.commands!.visibleChildren).toEqual([]);
        });

        it("prevents proxy registration after finalization", () => {
            const parent = createCommand("parent");
            const target = createApp("target");
            const proxy = zexi.cli.createProxy(target.entry, "dispatcher");

            ZexiCLICommand.finalize(parent.entry, ZexiCommandSymbol);

            expect(() => {
                parent.entry.proxy(proxy);
            }).toThrow("Cannot modify a finalized command");

            expect(parent.command.commands!.visibleChildren).toEqual([]);
        });
    });
});