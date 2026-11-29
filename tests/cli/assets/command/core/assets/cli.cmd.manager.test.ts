import zexi from "@/zexi";
import CLICommandManager from "@/core/cli/kernal/assets/commands/core/assets/cli.cmd.manager";
import { ZexiCLICommand } from "@/core/cli/kernal/assets/commands";
import { ZexiCommandSymbol } from "@/core/cli/kernal/assets/keys";
import type { CommandName } from "@/core/cli/kernal/types/types";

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

function createProxy(
    app: ReturnType<typeof createApp>,
    type: "delegator" | "dispatcher" = "delegator"
) {
    return zexi.cli.createProxy(app.entry, type);
}

describe("CLICommandManager", () => {
    describe("Construction", () => {
        it("creates a manager for its owning command", () => {
            const { command } = createApp("parent");

            expect(command.commands).toBeInstanceOf(CLICommandManager);
        });

        it("initializes with an empty native command collection", () => {
            const { command } = createApp("parent");

            expect(command.commands!.data.size).toBe(0);
        });

        it("initializes with no visible children", () => {
            const { command } = createApp("parent");

            expect(command.commands!.visibleChildren).toEqual([]);
        });
    });

    describe("Native Command Attachment", () => {
        it("attaches a child command", () => {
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

        it("assigns the owning command to the attached child", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(child.command.owner).toBe(parent.command);
        });

        it("stores commands using their canonical names", () => {
            const parent = createApp("parent");
            const child = createCommand("Build-Command");

            parent.entry.command(child.entry);

            expect(parent.command.commands!.data.has("build-command")).toBe(true);
            expect(parent.command.commands!.data.has("Build-Command")).toBe(false);
        });

        it("preserves native command insertion order", () => {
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

        it("does not add a command when validation fails", () => {
            const parent = createApp("parent");
            const first = createCommand("build");
            const second = createCommand("build");

            parent.entry.command(first.entry);

            expect(() => parent.entry.command(second.entry)).toThrow();

            expect(parent.command.commands!.data.size).toBe(1);
            expect(parent.command.commands!.data.get("build")).toBe(first.command);
        });

        it("does not change the candidate owner when validation fails", () => {
            const parent = createApp("parent");
            const first = createCommand("build");
            const second = createCommand("build");

            parent.entry.command(first.entry);

            expect(() => parent.entry.command(second.entry)).toThrow();

            expect(second.command.owner).toBeNull();
        });

        it("rejects attaching a command that has already been attached", () => {
            const firstParent = createApp("first");
            const secondParent = createApp("second");
            const child = createCommand("build");

            firstParent.entry.command(child.entry);

            expect(() => secondParent.entry.command(child.entry)).toThrow(
                /already attached/
            );

            expect(child.command.owner).toBe(firstParent.command);
            expect(secondParent.command.commands!.data.size).toBe(0);
        });
    });

    describe("Command Validation", () => {
        it("rejects duplicate canonical names", () => {
            const parent = createApp("parent");
            const first = createCommand("build");
            const second = createCommand("build");

            parent.entry.command(first.entry);

            expect(() => parent.entry.command(second.entry)).toThrow(
                /already registered/
            );
        });

        it("rejects a candidate whose canonical name conflicts with an existing alias", () => {
            const parent = createApp("parent");
            const first = createCommand("build");
            const second = createCommand("compile");

            first.entry.aliases("b");
            second.entry.aliases("c");

            parent.entry.command(first.entry);

            const conflicting = createCommand("b");

            expect(() => parent.entry.command(conflicting.entry)).toThrow(
                /already registered/
            );
        });

        it("rejects a candidate whose alias conflicts with an existing canonical name", () => {
            const parent = createApp("parent");
            const first = createCommand("build");
            const second = createCommand("compile");

            second.entry.aliases("build");

            parent.entry.command(first.entry);

            expect(() => parent.entry.command(second.entry)).toThrow(
                /already registered/
            );
        });

        it("rejects a candidate whose alias conflicts with an existing alias", () => {
            const parent = createApp("parent");
            const first = createCommand("build");
            const second = createCommand("compile");

            first.entry.aliases("b");
            second.entry.aliases("b");

            parent.entry.command(first.entry);

            expect(() => parent.entry.command(second.entry)).toThrow(
                /already registered/
            );
        });

        it("rejects a command already registered under another owner", () => {
            const firstParent = createApp("first");
            const secondParent = createApp("second");
            const child = createCommand("build");

            firstParent.entry.command(child.entry);

            expect(() => secondParent.entry.command(child.entry)).toThrow(
                /already attached/
            );

            expect(firstParent.command.commands!.data.get("build")).toBe(child.command);
            expect(secondParent.command.commands!.data.size).toBe(0);
        });

        it("rejects a command that is already attached to another owner command", () => {
            const firstParent = createApp("first");
            const secondParent = createApp("second");
            const child = createCommand("build");

            firstParent.entry.command(child.entry);

            expect(() => secondParent.entry.command(child.entry)).toThrow(
                'The command "build" is already attached to "first (static)"'
            );

            expect(firstParent.command.commands!.visibleChildren).toEqual([
                { cmd: child.command, provenance: "native" }
            ]);

            expect(secondParent.command.commands!.visibleChildren).toEqual([]);
        });
    });

    describe("Native Command Lookup", () => {
        it("finds a child by its canonical name", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(
                parent.command.commands!.find(["build" as CommandName])
            ).toBe(child.command);
        });

        it("finds a child by its alias", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            child.entry.aliases("b");
            parent.entry.command(child.entry);

            expect(
                parent.command.commands!.find(["b" as CommandName])
            ).toBe(child.command);
        });

        it("finds a child using any matching candidate name", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            child.entry.aliases("b");
            parent.entry.command(child.entry);

            expect(
                parent.command.commands!.find([
                    "missing",
                    "b"
                ] as CommandName[])
            ).toBe(child.command);
        });

        it("returns null when no candidate matches", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(
                parent.command.commands!.find(["missing" as CommandName])
            ).toBeNull();
        });

        it("returns null for an empty lookup", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(parent.command.commands!.find([])).toBeNull();
        });

        it("resolves the first matching command by registration order", () => {
            const parent = createApp("parent");
            const first = createCommand("first");
            const second = createCommand("second");

            first.entry.aliases("f");
            second.entry.aliases("s");

            parent.entry.command(first.entry);
            parent.entry.command(second.entry);

            expect(
                parent.command.commands!.find([
                    "s",
                    "f"
                ] as CommandName[])
            ).toBe(first.command);
        });

        it("prioritizes native commands over proxy-exposed commands", () => {
            const parent = createApp("parent");
            const native = createCommand("build");
            const target = createApp("target");
            const proxied = createCommand("build");

            target.entry.command(proxied.entry);

            parent.entry.proxy(createProxy(target, "dispatcher"));

            // Inject the native command after proxy validation to create
            // an overlap that cannot be registered through the public API.
            parent.command.commands!.data.set(native.command.name, native.command);

            expect(
                parent.command.commands!.find(["build" as CommandName])
            ).toBe(native.command);
        });
    });

    describe("Proxy Validation", () => {
        it("rejects attaching an already attached delegator target", () => {
            const firstParent = createApp("first");
            const secondParent = createApp("second");
            const target = createApp("target");

            firstParent.entry.proxy(createProxy(target, "delegator"));

            expect(() => {
                secondParent.entry.proxy(createProxy(target, "delegator"));
            }).toThrow(
                'The command "target" is already attached to "first (static)"'
            );

            expect(target.command.owner).toBe(firstParent.command);
            expect(firstParent.command.commands!.visibleChildren).toEqual([
                { cmd: target.command, provenance: "delegator" }
            ]);
            expect(secondParent.command.commands!.visibleChildren).toEqual([]);
        });

        it("rejects a delegator whose target name conflicts with a native command", () => {
            const parent = createApp("parent");
            const native = createCommand("target");
            const target = createApp("target");

            parent.entry.command(native.entry);

            expect(() => {
                parent.entry.proxy(createProxy(target, "delegator"));
            }).toThrow(/already registered/);

            expect(target.command.owner).toBeNull();
        });

        it("rejects a delegator whose target alias conflicts with a native command", () => {
            const parent = createApp("parent");
            const native = createCommand("build");
            const target = createApp("target");

            target.entry.aliases("b");
            parent.entry.command(native.entry);
            native.entry.aliases("b");

            expect(() => {
                parent.entry.proxy(createProxy(target, "delegator"));
            }).toThrow(/already registered/);
        });

        it("rejects a dispatcher when a lifted command conflicts with a native command", () => {
            const parent = createApp("parent");
            const native = createCommand("build");
            const target = createApp("target");
            const lifted = createCommand("build");

            target.entry.command(lifted.entry);
            parent.entry.command(native.entry);

            expect(() => {
                parent.entry.proxy(createProxy(target, "dispatcher"));
            }).toThrow(/already registered/);

            expect(target.command.owner).toBeNull();
            expect(parent.command.commands!.visibleChildren).toEqual([
                { cmd: native.command, provenance: "native" }
            ]);
        });

        it("rejects a dispatcher when a lifted command alias conflicts with a native command", () => {
            const parent = createApp("parent");
            const native = createCommand("build");
            const target = createApp("target");
            const lifted = createCommand("compile");

            native.entry.aliases("b");
            lifted.entry.aliases("b");

            target.entry.command(lifted.entry);
            parent.entry.command(native.entry);

            expect(() => {
                parent.entry.proxy(createProxy(target, "dispatcher"));
            }).toThrow(/already registered/);
        });

        it("rejects a dispatcher when one of its lifted commands conflicts with an existing delegator", () => {
            const parent = createApp("parent");
            const existingTarget = createApp("existing");
            const target = createApp("target");
            const lifted = createCommand("build");

            existingTarget.entry.aliases("b");
            lifted.entry.aliases("b");

            target.entry.command(lifted.entry);

            parent.entry.proxy(createProxy(existingTarget, "delegator"));

            expect(() => {
                parent.entry.proxy(createProxy(target, "dispatcher"));
            }).toThrow(/already registered/);
        });

        it("does not partially attach a dispatcher when one lifted command conflicts", () => {
            const parent = createApp("parent");
            const native = createCommand("build");
            const target = createApp("target");
            const first = createCommand("clean");
            const second = createCommand("build");

            target.entry.command(first.entry);
            target.entry.command(second.entry);
            parent.entry.command(native.entry);

            expect(() => {
                parent.entry.proxy(createProxy(target, "dispatcher"));
            }).toThrow(/already registered/);

            expect(target.command.owner).toBeNull();
            expect(parent.command.commands!.visibleChildren).toEqual([
                { cmd: native.command, provenance: "native" }
            ]);
        });
    });

    describe("Delegator Proxy Attachment", () => {
        it("attaches a delegator proxy", () => {
            const parent = createApp("parent");
            const target = createApp("target");

            parent.entry.proxy(createProxy(target, "delegator"));

            expect(target.command.owner).toBe(parent.command);
        });

        it("assigns the delegator proxiation type to the target root", () => {
            const parent = createApp("parent");
            const target = createApp("target");

            parent.entry.proxy(createProxy(target, "delegator"));

            expect(target.command.proxiation.type).toBe("delegator");
        });

        it("exposes the target root as a visible child", () => {
            const parent = createApp("parent");
            const target = createApp("target");

            parent.entry.proxy(createProxy(target, "delegator"));

            expect(parent.command.commands!.visibleChildren).toContainEqual({
                cmd: target.command,
                provenance: "delegator"
            });
        });

        it("resolves the target root by its canonical name", () => {
            const parent = createApp("parent");
            const target = createApp("target");

            parent.entry.proxy(createProxy(target, "delegator"));

            expect(
                parent.command.commands!.find(["target" as CommandName])
            ).toBe(target.command);
        });

        it("resolves the target root by its alias", () => {
            const parent = createApp("parent");
            const target = createApp("target");

            target.entry.aliases("t");
            parent.entry.proxy(createProxy(target, "delegator"));

            expect(
                parent.command.commands!.find(["t" as CommandName])
            ).toBe(target.command);
        });

        it("does not expose the target's own children as direct children of the parent", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);
            parent.entry.proxy(createProxy(target, "delegator"));

            const visible = parent.command.commands!.visibleChildren;

            expect(visible).toContainEqual({
                cmd: target.command,
                provenance: "delegator"
            });

            expect(visible).not.toContainEqual({
                cmd: child.command,
                provenance: "native"
            });
        });
    });

    describe("Dispatcher Proxy Attachment", () => {
        it("attaches a dispatcher proxy", () => {
            const parent = createApp("parent");
            const target = createApp("target");

            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(target.command.owner).toBe(parent.command);
        });

        it("assigns the dispatcher proxiation type to the target root", () => {
            const parent = createApp("parent");
            const target = createApp("target");

            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(target.command.proxiation.type).toBe("dispatcher");
        });

        it("does not expose the target root as a visible child", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);
            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(
                parent.command.commands!.visibleChildren
                    .some(({ cmd }) => cmd === target.command)
            ).toBe(false);
        });

        it("exposes the target's direct children as visible siblings", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const first = createCommand("build");
            const second = createCommand("clean");

            target.entry.command(first.entry);
            target.entry.command(second.entry);
            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(parent.command.commands!.visibleChildren).toEqual([
                { cmd: first.command, provenance: "dispatcher" },
                { cmd: second.command, provenance: "dispatcher" }
            ]);
        });

        it("preserves the ownership of dispatcher-lifted commands", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);
            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(target.command.owner).toBe(parent.command);
            expect(child.command.owner).toBe(target.command);
        });

        it("resolves a dispatcher-lifted command by its canonical name", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);
            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(
                parent.command.commands!.find(["build" as CommandName])
            ).toBe(child.command);
        });

        it("resolves a dispatcher-lifted command by its alias", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            child.entry.aliases("b");
            target.entry.command(child.entry);
            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(
                parent.command.commands!.find(["b" as CommandName])
            ).toBe(child.command);
        });

        it("does not expose dispatcher target names as visible children", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);
            parent.entry.proxy(createProxy(target, "dispatcher"));

            const names = parent.command.commands!.visibleChildren
                .map(({ cmd }) => cmd.name);

            expect(names).not.toContain("target");
            expect(names).toContain("build" as CommandName);
        });

        it("does not expose nested descendants as direct visible children", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");
            const nested = createCommand("watch");

            child.entry.command(nested.entry);
            target.entry.command(child.entry);
            parent.entry.proxy(createProxy(target, "dispatcher"));

            const visible = parent.command.commands!.visibleChildren;

            expect(visible).toContainEqual({
                cmd: child.command,
                provenance: "dispatcher"
            });

            expect(visible.some(({ cmd }) => cmd === nested.command)).toBe(false);
        });
    });

    describe("Proxy Lookup", () => {
        it("continues searching when a delegator proxy does not match", () => {
            const parent = createApp("parent");
            const firstTarget = createApp("first");
            const secondTarget = createApp("second");

            parent.entry.proxy(createProxy(firstTarget, "delegator"));
            parent.entry.proxy(createProxy(secondTarget, "delegator"));

            expect(
                parent.command.commands!.find(["second" as CommandName])
            ).toBe(secondTarget.command);
        });

        it("continues searching when a dispatcher proxy does not match", () => {
            const parent = createApp("parent");
            const firstTarget = createApp("first");
            const secondTarget = createApp("second");
            const child = createCommand("build");

            secondTarget.entry.command(child.entry);

            parent.entry.proxy(createProxy(firstTarget, "dispatcher"));
            parent.entry.proxy(createProxy(secondTarget, "dispatcher"));

            expect(
                parent.command.commands!.find(["build" as CommandName])
            ).toBe(child.command);
        });

        it("resolves commands exposed by multiple dispatchers", () => {
            const parent = createApp("parent");
            const firstTarget = createApp("first");
            const secondTarget = createApp("second");
            const first = createCommand("build");
            const second = createCommand("compile");

            firstTarget.entry.command(first.entry);
            secondTarget.entry.command(second.entry);

            parent.entry.proxy(createProxy(firstTarget, "dispatcher"));
            parent.entry.proxy(createProxy(secondTarget, "dispatcher"));

            const manager = parent.command.commands!;

            expect(manager.find(["build" as CommandName])).toBe(first.command);
            expect(manager.find(["compile" as CommandName])).toBe(second.command);
        });
    });

    describe("Visible Children", () => {
        it("returns native children with native provenance", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            expect(parent.command.commands!.visibleChildren).toEqual([
                { cmd: child.command, provenance: "native" }
            ]);
        });

        it("returns delegator targets with delegator provenance", () => {
            const parent = createApp("parent");
            const target = createApp("target");

            parent.entry.proxy(createProxy(target, "delegator"));

            expect(parent.command.commands!.visibleChildren).toEqual([
                { cmd: target.command, provenance: "delegator" }
            ]);
        });

        it("returns dispatcher-lifted children with dispatcher provenance", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);
            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(parent.command.commands!.visibleChildren).toEqual([
                { cmd: child.command, provenance: "dispatcher" }
            ]);
        });

        it("places native children before proxy-exposed children", () => {
            const parent = createApp("parent");
            const native = createCommand("native");
            const delegator = createApp("delegator");
            const dispatcher = createApp("dispatcher");
            const lifted = createCommand("lifted");

            dispatcher.entry.command(lifted.entry);

            parent.entry.command(native.entry);
            parent.entry.proxy(createProxy(delegator, "delegator"));
            parent.entry.proxy(createProxy(dispatcher, "dispatcher"));

            expect(
                parent.command.commands!.visibleChildren.map(({ cmd }) => cmd)
            ).toEqual([
                native.command,
                delegator.command,
                lifted.command
            ]);
        });

        it("preserves proxy attachment order", () => {
            const parent = createApp("parent");
            const first = createApp("first");
            const second = createApp("second");
            const third = createApp("third");

            parent.entry.proxy(createProxy(first, "delegator"));
            parent.entry.proxy(createProxy(second, "delegator"));
            parent.entry.proxy(createProxy(third, "delegator"));

            expect(
                parent.command.commands!.visibleChildren.map(({ cmd }) => cmd)
            ).toEqual([
                first.command,
                second.command,
                third.command
            ]);
        });

        it("preserves dispatcher child insertion order", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const first = createCommand("first");
            const second = createCommand("second");
            const third = createCommand("third");

            target.entry.command(first.entry);
            target.entry.command(second.entry);
            target.entry.command(third.entry);

            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(
                parent.command.commands!.visibleChildren.map(({ cmd }) => cmd)
            ).toEqual([
                first.command,
                second.command,
                third.command
            ]);
        });

        it("returns an empty array when no children or proxies are attached", () => {
            const parent = createApp("parent");

            expect(parent.command.commands!.visibleChildren).toEqual([]);
        });

        it("does not include proxies in the native data map", () => {
            const parent = createApp("parent");
            const target = createApp("target");
            const child = createCommand("build");

            target.entry.command(child.entry);
            parent.entry.proxy(createProxy(target, "dispatcher"));

            expect(parent.command.commands!.data.size).toBe(0);
            expect(parent.command.commands!.data.has("build")).toBe(false);
        });

        it("returns the native data map directly", () => {
            const parent = createApp("parent");
            const child = createCommand("build");

            parent.entry.command(child.entry);

            const data = parent.command.commands!.data;

            expect(data).toBe(parent.command.commands!.data);
        });
    });
});