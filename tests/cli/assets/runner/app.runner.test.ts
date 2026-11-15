import zexi from "@/index";
import CLICommand from "@/core/cli/kernal/assets/command/core/cli.command";
import CLIOption from "@/core/cli/kernal/assets/option/option";
import AppRunner from "@/core/cli/kernal/assets/runner/app.runner";
import ZexiApp from "@/core/cli/kernal/assets/app/app";
import { ZexiCommandSymbol } from "@/core/cli/kernal/assets/keys";
import type { CommandContext } from "@/core/cli/kernal/assets/runner/context/cmd.context";

const makeArgv = (args: string[]) => {
    process.argv = ["node", "test", ...args];
};

describe("AppRunner (modern CLICommand model)", () => {
    const originalArgv = process.argv;

    afterEach(() => {
        process.argv = [...originalArgv];
        mock.restore();
    });

    it("runs middleware, seen handlers, and action in order", async () => {
        makeArgv(["build", "--count=2", "--", "pos1"]);

        const root = new CLICommand("root", "static");
        const build = new CLICommand("build", "static");
        root.commands.add(build);

        build.options.add(new CLIOption({
            name: "count",
            dataType: "number",
            required: true,
        }));

        const events: string[] = [];

        root.set.handler.onSeen(async () => {
            events.push("seen:root");
        });

        build.set.handler.onSeen(async () => {
            throw new Error("ignored seen error");
        });

        build.set.handler.onAction(async (ctx: CommandContext) => {
            events.push(`action:${ctx.options.get("count")}:${ctx.args.positional.join(",")}`);
        });

        const runner = new AppRunner(root);

        await runner.run();

        expect(events).toEqual([
            "seen:root",
            "action:2:pos1",
        ]);
        expect(runner.running).toBe(false);
    });

    it("warns when unknown options are provided", async () => {
        makeArgv(["build", "--unknown=true"]);

        const warnSpy = spyOn(zexi.terminal, 'warn').mockImplementation(async () => undefined);

        const root = new CLICommand("root", "static");
        const build = new CLICommand("build", "static");

        root.commands.add(build);

        build.set.handler.onAction(async () => undefined);

        const runner = new AppRunner(root);
        await runner.run();

        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(warnSpy.mock.calls[0][0]).toContain("unknown");
        expect(warnSpy.mock.calls[0][1]).toEqual(
            { ansi: false },
        );
    });

    it("throws on invalid option type and resets running state", async () => {
        makeArgv(["build", "--count=abc"]);

        const root = new CLICommand("root", "static");
        const build = new CLICommand("build", "static");

        root.commands.add(build);

        build.options.add(new CLIOption({
            name: "count",
            dataType: "number",
            required: true,
        }));

        build.set.handler.onAction(async () => undefined);

        const runner = new AppRunner(root);

        await expect(runner.run()).rejects.toThrow(
            'Invalid number value "abc" for option "count"'
        );

        expect(runner.running).toBe(false);
    });

    it("sets a declared boolean option to false with --no-<name>", async () => {
        makeArgv(["build", "--no-emit"]);

        const root = new CLICommand("root", "static");
        const build = new CLICommand("build", "static");
        root.commands.add(build);

        build.options.add(new CLIOption({
            name: "emit",
            dataType: "boolean",
            defaultValue: true,
        }));

        let emit: unknown;
        build.set.handler.onAction(async ctx => {
            emit = ctx.options.get("emit");
        });

        await new AppRunner(root).run();

        expect(emit).toBe(false);
    });

    it("rejects --no-<name> when the declared option is not boolean", async () => {
        makeArgv(["build", "--no-output"]);

        const root = new CLICommand("root", "static");
        const build = new CLICommand("build", "static");
        root.commands.add(build);

        build.options.add(new CLIOption({
            name: "output",
            dataType: "string",
        }));

        const runner = new AppRunner(root);

        await expect(runner.run()).rejects.toThrow(
            'Option "output" is not boolean and cannot be negated',
        );
    });

    it("delegates execution to another app and resolves its command", async () => {
        makeArgv(["proxy", "run"]);

        const root = new CLICommand("root", "static");

        // Create delegated app
        const delegatedApp = new ZexiApp({ name: "target-app" });
        const delegatedRoot = delegatedApp._internal.accessCMD(ZexiCommandSymbol)!;

        // Add a real executable command INSIDE the delegated app
        const runCmd = new CLICommand("run", "dynamic");
        runCmd.set.handler.onAction(async () => {
            return "delegated-result";
        });

        delegatedRoot.commands.add(runCmd);

        // Delegator (dynamic only, no action)
        const proxy = new CLICommand("proxy", "dynamic", delegatedApp);
        root.commands.add(proxy);

        const runner = new AppRunner(root);

        const result = await runner.run();

        expect(result).toBe("delegated-result");
        expect(runner.running).toBe(false);
    });
});