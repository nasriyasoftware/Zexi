import zexi from "@/zexi";
import ZexiCommandController from "@/core/cli/kernal/assets/commands/core/zexi.cmd.controller";
import { ZexiCLICommand } from "@/core/cli/kernal/assets/commands";
import { ZexiCommandSymbol } from "@/core/cli/kernal/assets/keys";
import type { CLICommandHandler, CLICommandMiddlewareHandler } from "@/core/cli/kernal/assets/commands/core/types";
import type { CLIOptionParams } from "@/core/cli/kernal/assets/option/types";
import type { CommandName, OptionAbbrev, OptionName } from "@/core/cli/kernal/types/types";
import CLICommand from "@/core/cli/kernal/assets/commands/core/assets/cli.command";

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

function createController(name: string, isDynamic = false) {
    const { entry, command } = createCommand(name, isDynamic);
    const controller = new ZexiCommandController(command);

    return { entry, command, controller };
}

describe("ZexiCommandController", () => {
    describe("Construction", () => {
        it("retains the underlying command", () => {
            const { command, controller } = createController("build");

            expect(controller.cmd).toBe(command);
        });

        it("starts unfinalized", () => {
            const { controller } = createController("build");

            expect(controller.finalized).toBe(false);
        });

        it("creates controllers for static commands", () => {
            const { command, controller } = createController("build");

            expect(command.mode).toBe("static");
            expect(controller.cmd).toBe(command);
        });

        it("creates controllers for dynamic commands", () => {
            const { command, controller } = createController("build", true);

            expect(command.mode).toBe("dynamic");
            expect(controller.cmd).toBe(command);
        });
    });

    describe("Handler Registration", () => {
        it("accepts an onSeen handler", () => {
            const { controller } = createController("build");
            const handler = mock(() => { }) as CLICommandHandler;

            expect(() => controller.onSeen(handler)).not.toThrow();
        });

        it("accepts multiple onSeen handlers", () => {
            const { controller } = createController("build");
            const first = mock(() => { }) as CLICommandHandler;
            const second = mock(() => { }) as CLICommandHandler;

            expect(() => {
                controller.onSeen(first);
                controller.onSeen(second);
            }).not.toThrow();
        });

        it("accepts an onAction handler", () => {
            const { controller } = createController("build");
            const handler = mock(() => { }) as CLICommandHandler;

            expect(() => controller.onAction(handler)).not.toThrow();
        });

        it("does not enforce finalization when registering onSeen handlers", () => {
            const { controller } = createController("build");
            const handler = mock(() => { }) as CLICommandHandler;

            controller.finalized = true;

            expect(() => controller.onSeen(handler)).not.toThrow();
        });

        it("does not enforce finalization when registering onAction handlers", () => {
            const { controller } = createController("build");
            const handler = mock(() => { }) as CLICommandHandler;

            controller.finalized = true;

            expect(() => controller.onAction(handler)).not.toThrow();
        });

        it("replaces the previously registered action handler", () => {
            const { command, controller } = createController("build");
            const first = mock(() => { });
            const second = mock(() => { });

            controller.onAction(first as CLICommandHandler);
            controller.onAction(second as CLICommandHandler);

            const handlers = CLICommand.getHandlers(command, ZexiCommandSymbol);
            expect(handlers.onAction).toBe(second);
        });
    });

    describe("Middleware Registration", () => {
        it("accepts middleware", () => {
            const { controller } = createController("build");
            const middleware = mock(() => { }) as CLICommandMiddlewareHandler;

            expect(() => controller.use(middleware)).not.toThrow();
        });

        it("accepts multiple middleware handlers", () => {
            const { controller } = createController("build");
            const first = mock(() => { }) as CLICommandMiddlewareHandler;
            const second = mock(() => { }) as CLICommandMiddlewareHandler;

            expect(() => {
                controller.use(first);
                controller.use(second);
            }).not.toThrow();
        });

        it("does not enforce finalization when registering middleware", () => {
            const { controller } = createController("build");
            const middleware = mock(() => { }) as CLICommandMiddlewareHandler;

            controller.finalized = true;

            expect(() => controller.use(middleware)).not.toThrow();
        });

        it("delegates middleware validation to the underlying command", () => {
            const { controller } = createController("build");

            expect(() => {
                controller.use(null as unknown as CLICommandMiddlewareHandler);
            }).toThrow();
        });
    });

    describe("Description", () => {
        it("sets the command description", () => {
            const { command, controller } = createController("build");

            controller.setDescription("Build the project");

            expect(command.description).toBe("Build the project");
        });

        it("clears the description when undefined is supplied", () => {
            const { command, controller } = createController("build");

            controller.setDescription("Build the project");
            controller.setDescription(undefined);

            expect(command.description).toBeUndefined();
        });

        it("clears the description when null is supplied", () => {
            const { command, controller } = createController("build");

            controller.setDescription("Build the project");
            controller.setDescription(null);

            expect(command.description).toBeUndefined();
        });

        it("rejects an empty description", () => {
            const { command, controller } = createController("build");

            expect(() => {
                controller.setDescription("");
            }).toThrow("Expected description to be a non-empty string, but it was empty");

            expect(command.description).toBeUndefined();
        });

        it("rejects description changes after finalization", () => {
            const { command, controller } = createController("build");

            controller.finalized = true;

            expect(() => {
                controller.setDescription("Updated description");
            }).toThrow("Cannot modify a finalized command");

            expect(command.description).toBeUndefined();
        });
    });

    describe("Aliases", () => {
        it("sets a single alias", () => {
            const { command, controller } = createController("build");

            controller.setAliases("b");

            expect(command.aliases).toEqual(["b"] as CommandName[]);
        });

        it("sets multiple aliases", () => {
            const { command, controller } = createController("build");

            controller.setAliases(["b", "compile"]);

            expect(command.aliases).toEqual(["b", "compile"] as CommandName[]);
        });

        it("replaces previously configured aliases", () => {
            const { command, controller } = createController("build");

            controller.setAliases(["b", "compile"]);
            controller.setAliases(["make"]);

            expect(command.aliases).toEqual(["make"] as CommandName[]);
        });

        it("clears aliases when an empty array is supplied", () => {
            const { command, controller } = createController("build");

            controller.setAliases(["b", "compile"]);
            controller.setAliases([]);

            expect(command.aliases).toEqual([] as CommandName[]);
        });

        it("rejects alias changes after finalization", () => {
            const { command, controller } = createController("build");

            controller.setAliases("b");
            controller.finalized = true;

            expect(() => {
                controller.setAliases("compile");
            }).toThrow("Cannot modify a finalized command");

            expect(command.aliases).toEqual(["b"] as CommandName[]);
        });
    });

    describe("Option Management", () => {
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
            const { command, controller } = createController("build");

            const result = controller.addOptions(verboseOption);
            const option = command.options.find(["verbose", "v"] as OptionName[]);

            expect(option).not.toBeNull();
            expect(option?.name).toBe("verbose" as OptionName);
            expect(option?.abbrev).toBe("v" as OptionAbbrev);
            expect(result).toBe(controller);
        });

        it("adds multiple options", () => {
            const { command, controller } = createController("build");

            const result = controller.addOptions([
                verboseOption,
                forceOption
            ]);

            expect(command.options.find(["verbose", "v"] as OptionName[])?.name).toBe("verbose" as OptionName);
            expect(command.options.find(["force", "f"] as OptionName[])?.name).toBe("force" as OptionName);
            expect(result).toBe(controller);
        });

        it("allows options with different names and abbreviations", () => {
            const { command, controller } = createController("build");

            controller.addOptions([
                verboseOption,
                forceOption
            ]);

            expect(command.options.find(["verbose"] as OptionName[])).not.toBeNull();
            expect(command.options.find(["force"] as OptionName[])).not.toBeNull();
        });

        it("rejects an option whose name conflicts with an existing option", () => {
            const { command, controller } = createController("build");

            controller.addOptions(verboseOption);

            expect(() => {
                controller.addOptions({
                    name: "verbose",
                    abbrev: "x",
                    dataType: "boolean"
                });
            }).toThrow(/already exists/);

            expect(command.options.find(["verbose", "v"] as OptionName[])).not.toBeNull();
        });

        it("rejects an option whose abbreviation conflicts with an existing option", () => {
            const { command, controller } = createController("build");

            controller.addOptions(verboseOption);

            expect(() => {
                controller.addOptions({
                    name: "quiet",
                    abbrev: "v",
                    dataType: "boolean"
                });
            }).toThrow(/already exists/);

            expect(command.options.find(["quiet", "v"] as OptionName[])?.name).toBe("verbose" as OptionName);
        });

        it("does not add earlier options in a batch when a later option conflicts with an existing option", () => {
            const { command, controller } = createController("build");

            controller.addOptions(verboseOption);

            expect(() => {
                controller.addOptions([
                    forceOption,
                    {
                        name: "verbose",
                        abbrev: "x",
                        dataType: "boolean"
                    }
                ]);
            }).toThrow(/already exists/);

            expect(command.options.find(["force", "f"] as OptionName[])).toBeNull();
            expect(command.options.find(["verbose", "v"] as OptionName[])).not.toBeNull();
        });

        it("rejects adding options after finalization", () => {
            const { command, controller } = createController("build");

            controller.finalized = true;

            expect(() => {
                controller.addOptions(verboseOption);
            }).toThrow("Cannot modify a finalized command");

            expect(command.options.find(["verbose", "v"] as OptionName[])).toBeNull();
        });

        it("returns the controller for fluent configuration", () => {
            const { controller } = createController("build");

            expect(controller.addOptions(verboseOption)).toBe(controller);
        });
    });

    describe("Subcommand Management", () => {
        it("adds a single command to the command manager", () => {
            const parent = createController("parent");
            const child = createCommand("build");

            const result = parent.controller.addCommands(child.entry);

            expect(parent.command.commands!.find(["build" as CommandName])).toBe(child.command);
            expect(child.command.owner).toBe(parent.command);
            expect(result).toBe(parent.controller);
        });

        it("adds multiple commands to the command manager", () => {
            const parent = createController("parent");
            const first = createCommand("build");
            const second = createCommand("clean");

            const result = parent.controller.addCommands([
                first.entry,
                second.entry
            ]);

            expect(parent.command.commands!.find(["build" as CommandName])).toBe(first.command);
            expect(parent.command.commands!.find(["clean" as CommandName])).toBe(second.command);
            expect(first.command.owner).toBe(parent.command);
            expect(second.command.owner).toBe(parent.command);
            expect(result).toBe(parent.controller);
        });

        it("rejects adding commands to a dynamic command", () => {
            const parent = createController("parent", true);
            const child = createCommand("build");

            expect(() => {
                parent.controller.addCommands(child.entry);
            }).toThrow("Cannot add commands to a dynamic command");

            expect(child.command.owner).toBeNull();
        });

        it("checks dynamic mode before checking finalization", () => {
            const parent = createController("parent", true);
            const child = createCommand("build");

            parent.controller.finalized = true;

            expect(() => {
                parent.controller.addCommands(child.entry);
            }).toThrow("Cannot add commands to a dynamic command");

            expect(child.command.owner).toBeNull();
        });

        it("rejects adding commands after finalization", () => {
            const parent = createController("parent");
            const child = createCommand("build");

            parent.controller.finalized = true;

            expect(() => {
                parent.controller.addCommands(child.entry);
            }).toThrow("Cannot modify a finalized command");

            expect(child.command.owner).toBeNull();
            expect(parent.command.commands!.visibleChildren).toEqual([]);
        });

        it("delegates duplicate command validation to the command manager", () => {
            const parent = createController("parent");
            const first = createCommand("build");
            const second = createCommand("build");

            parent.controller.addCommands(first.entry);

            expect(() => {
                parent.controller.addCommands(second.entry);
            }).toThrow(/already registered/);

            expect(first.command.owner).toBe(parent.command);
            expect(second.command.owner).toBeNull();
        });

        it("delegates command ownership validation to the command manager", () => {
            const firstParent = createController("first");
            const secondParent = createController("second");
            const child = createCommand("build");

            firstParent.controller.addCommands(child.entry);

            expect(() => {
                secondParent.controller.addCommands(child.entry);
            }).toThrow(/already attached/);

            expect(child.command.owner).toBe(firstParent.command);
            expect(secondParent.command.commands!.visibleChildren).toEqual([]);
        });

        it("returns the controller for fluent configuration", () => {
            const parent = createController("parent");
            const child = createCommand("build");

            expect(parent.controller.addCommands(child.entry)).toBe(parent.controller);
        });
    });

    describe("Authorization", () => {
        it("authorizes the Zexi command symbol", () => {
            const { controller } = createController("build");

            expect(controller.auth(ZexiCommandSymbol)).toBe(true);
        });

        it("rejects a different symbol", () => {
            const { controller } = createController("build");

            expect(controller.auth(Symbol("other"))).toBe(false);
        });

        it("rejects an omitted authorization symbol", () => {
            const { controller } = createController("build");

            expect(controller.auth()).toBe(false);
        });
    });

    describe("Finalization", () => {
        it("finalizes the controller", () => {
            const { controller } = createController("build");

            controller.finalized = true;

            expect(controller.finalized).toBe(true);
        });

        it("rejects finalizing an already finalized controller", () => {
            const { controller } = createController("build");

            controller.finalized = true;

            expect(() => {
                controller.finalized = true;
            }).toThrow("Cannot modify a finalized command");

            expect(controller.finalized).toBe(true);
        });

        it("does not allow the finalized state to be reset", () => {
            const { controller } = createController("build");

            controller.finalized = true;

            expect(() => {
                (controller as any).finalized = false;
            }).toThrow();

            expect(controller.finalized).toBe(true);
        });

        it("prevents metadata changes after finalization", () => {
            const { command, controller } = createController("build");

            controller.setDescription("Original description");
            controller.setAliases(["b"]);
            controller.finalized = true;

            expect(() => controller.setDescription("Updated description")).toThrow(
                "Cannot modify a finalized command"
            );

            expect(() => controller.setAliases(["compile"])).toThrow(
                "Cannot modify a finalized command"
            );

            expect(command.description).toBe("Original description");
            expect(command.aliases).toEqual(["b"] as CommandName[]);
        });

        it("prevents option registration after finalization", () => {
            const { command, controller } = createController("build");

            controller.finalized = true;

            expect(() => {
                controller.addOptions({
                    name: "verbose",
                    abbrev: "v",
                    dataType: "boolean"
                });
            }).toThrow("Cannot modify a finalized command");

            expect(command.options.find(["verbose", "v"] as OptionName[])).toBeNull();
        });

        it("prevents subcommand registration after finalization", () => {
            const parent = createController("parent");
            const child = createCommand("build");

            parent.controller.finalized = true;

            expect(() => {
                parent.controller.addCommands(child.entry);
            }).toThrow("Cannot modify a finalized command");

            expect(child.command.owner).toBeNull();
            expect(parent.command.commands!.visibleChildren).toEqual([]);
        });

        it("does not prevent handler or middleware registration after finalization", () => {
            const { controller } = createController("build");

            const onSeen = mock(() => { }) as CLICommandHandler;
            const onAction = mock(() => { }) as CLICommandHandler;
            const middleware = mock(() => { }) as CLICommandMiddlewareHandler;

            controller.finalized = true;

            expect(() => {
                controller.onSeen(onSeen);
                controller.onAction(onAction);
                controller.use(middleware);
            }).not.toThrow();
        });
    });
});