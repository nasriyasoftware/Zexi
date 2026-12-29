import zexi from "@/index";
import AppRunner from "@/core/cli/kernal/assets/runner/app.runner";
import CLIRuntimeError from "@/core/cli/kernal/utils/runtime.error";
import { ZexiCLICommand } from "@/core/cli/kernal/assets/commands";
import { ZexiCommandSymbol } from "@/core/cli/kernal/assets/keys";
import type { CommandContext } from "@/core/cli/kernal/assets/runner/context/cmd.context";

const makeArgv = (args: string[]) => {
    process.argv = ["node", "test", ...args];
};

const createRunner = (app: ReturnType<typeof zexi.cli.createApp>) => {
    const root = ZexiCLICommand.accessCMD(app, ZexiCommandSymbol)!;
    return new AppRunner(root);
};

describe("AppRunner", () => {
    const originalArgv = [...process.argv];

    afterEach(() => {
        process.argv = [...originalArgv];
        mock.restore();
    });

    describe("Execution", () => {
        it("runs root onRun, seen handlers, and the action in the correct order", async () => {
            makeArgv(["build", "--count=2", "--", "pos1"]);

            const events: string[] = [];

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "count",
                    dataType: "number",
                    required: true
                })
                .onSeen(async () => {
                    events.push("seen:build");
                })
                .action(async (ctx: CommandContext) => {
                    events.push(
                        `action:${ctx.options.get("count")}:${ctx.args.positional.join(",")}`
                    );
                });

            const app = zexi.cli.createApp("root")
                .onRun(async () => {
                    events.push("run:root");
                })
                .onSeen(async () => {
                    events.push("seen:root");
                })
                .command(build);

            const runner = createRunner(app);

            await runner.run();

            expect(events).toEqual([
                "run:root",
                "seen:root",
                "seen:build",
                "action:2:pos1"
            ]);

            expect(runner.running).toBe(false);
        });

        it("returns the value produced by the command action", async () => {
            makeArgv(["build"]);

            const build = zexi.cli.createCommand("build")
                .action(async () => "build-result");

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            await expect(runner.run()).resolves.toBe("build-result");
        });

        it("resets the running state after successful execution", async () => {
            makeArgv(["build"]);

            const build = zexi.cli.createCommand("build")
                .action(async () => undefined);

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            await runner.run();

            expect(runner.running).toBe(false);
        });

        it("resets the running state when execution fails", async () => {
            makeArgv(["build"]);

            const failure = new Error("Action failed");

            const build = zexi.cli.createCommand("build")
                .action(async () => {
                    throw failure;
                });

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            await expect(runner.run()).rejects.toBeInstanceOf(CLIRuntimeError);
            expect(runner.running).toBe(false);
        });

        it("wraps command execution failures and preserves the original cause", async () => {
            makeArgv(["build"]);

            const failure = new Error("Action failed");

            const build = zexi.cli.createCommand("build").action(async () => {
                throw failure;
            });

            const app = zexi.cli.createApp("root").command(build);

            const runner = createRunner(app);

            try {
                await runner.run();
                throw new Error("Expected runner.run() to reject");
            } catch (error) {
                expect(error).toBeInstanceOf(CLIRuntimeError);
                expect((error as CLIRuntimeError).cause).toBe(failure);
            }
        });
    });

    describe("Lifecycle handlers", () => {
        it("propagates a rejected root onRun handler without wrapping it", async () => {
            makeArgv(["build"]);

            const failure = new Error("Root onRun failed");

            const build = zexi.cli.createCommand("build")
                .action(async () => undefined);

            const app = zexi.cli.createApp("root")
                .onRun(async () => {
                    throw failure;
                })
                .command(build);

            const runner = createRunner(app);

            await expect(runner.run()).rejects.toBe(failure);
            expect(runner.running).toBe(false);
        });

        it("propagates a rejected root onSeen handler without wrapping it", async () => {
            makeArgv(["build"]);

            const failure = new Error("Root onSeen failed");

            const build = zexi.cli.createCommand("build")
                .action(async () => undefined);

            const app = zexi.cli.createApp("root")
                .onSeen(async () => {
                    throw failure;
                })
                .command(build);

            const runner = createRunner(app);

            await expect(runner.run()).rejects.toBe(failure);
            expect(runner.running).toBe(false);
        });

        it("propagates a rejected command onSeen handler without wrapping it", async () => {
            makeArgv(["build"]);

            const failure = new Error("Build onSeen failed");

            const build = zexi.cli.createCommand("build")
                .onSeen(async () => {
                    throw failure;
                })
                .action(async () => undefined);

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            await expect(runner.run()).rejects.toBe(failure);
            expect(runner.running).toBe(false);
        });

        it("does not execute the action after a lifecycle handler rejects", async () => {
            makeArgv(["build"]);

            const failure = new Error("Handler failed");
            const action = mock(async () => undefined);

            const build = zexi.cli.createCommand("build")
                .onSeen(async () => {
                    throw failure;
                })
                .action(action);

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            await expect(runner.run()).rejects.toBe(failure);

            expect(action).not.toHaveBeenCalled();
        });

        it("does not run later seen handlers after a lifecycle handler rejects", async () => {
            makeArgv(["build"]);

            const failure = new Error("First handler failed");
            const events: string[] = [];

            const build = zexi.cli.createCommand("build")
                .onSeen(async () => {
                    events.push("seen:build");
                    throw failure;
                })
                .action(async () => {
                    events.push("action:build");
                });

            const app = zexi.cli.createApp("root")
                .onSeen(async () => {
                    events.push("seen:root");
                })
                .command(build);

            const runner = createRunner(app);

            await expect(runner.run()).rejects.toBe(failure);

            expect(events).toEqual(["seen:root", "seen:build"]);
        });
    });

    describe("Option parsing", () => {
        it("parses string, number, and boolean options", async () => {
            makeArgv([
                "build",
                "--name=release",
                "--count=3",
                "--verbose=true"
            ]);

            let received: Record<string, unknown> = {};

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "name",
                    dataType: "string"
                })
                .option({
                    name: "count",
                    dataType: "number"
                })
                .option({
                    name: "verbose",
                    dataType: "boolean"
                })
                .action(async (ctx: CommandContext) => {
                    received = {
                        name: ctx.options.get("name"),
                        count: ctx.options.get("count"),
                        verbose: ctx.options.get("verbose")
                    };
                });

            const app = zexi.cli.createApp("root")
                .command(build);

            await createRunner(app).run();

            expect(received).toEqual({
                name: "release",
                count: 3,
                verbose: true
            });
        });

        it("uses default values for options that were not provided", async () => {
            makeArgv(["build"]);

            let received: Record<string, unknown> = {};

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "output",
                    dataType: "string",
                    defaultValue: "dist"
                })
                .option({
                    name: "count",
                    dataType: "number",
                    defaultValue: 5
                })
                .option({
                    name: "verbose",
                    dataType: "boolean",
                    defaultValue: false
                })
                .action(async (ctx: CommandContext) => {
                    received = {
                        output: ctx.options.get("output"),
                        count: ctx.options.get("count"),
                        verbose: ctx.options.get("verbose")
                    };
                });

            const app = zexi.cli.createApp("root")
                .command(build);

            await createRunner(app).run();

            expect(received).toEqual({
                output: "dist",
                count: 5,
                verbose: false
            });
        });

        it("rejects a missing required option", async () => {
            makeArgv(["build"]);

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "output",
                    dataType: "string",
                    required: true
                })
                .action(async () => undefined);

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            try {
                await runner.run();
                throw new Error("Expected runner.run() to reject");
            } catch (error) {
                expect(error).toBeInstanceOf(CLIRuntimeError);
                expect((error as CLIRuntimeError).message).toContain(
                    'Option "output" is required'
                );
            }

            expect(runner.running).toBe(false);
        });

        it("rejects an invalid number option", async () => {
            makeArgv(["build", "--count=abc"]);

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "count",
                    dataType: "number"
                })
                .action(async () => undefined);

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            try {
                await runner.run();
                throw new Error("Expected runner.run() to reject");
            } catch (error) {
                expect(error).toBeInstanceOf(CLIRuntimeError);
                expect((error as CLIRuntimeError).message).toContain(
                    'Invalid number value "abc"'
                );
            }

            expect(runner.running).toBe(false);
        });

        it("rejects an invalid boolean option", async () => {
            makeArgv(["build", "--verbose=invalid"]);

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "verbose",
                    dataType: "boolean"
                })
                .action(async () => undefined);

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            try {
                await runner.run();
                throw new Error("Expected runner.run() to reject");
            } catch (error) {
                expect(error).toBeInstanceOf(CLIRuntimeError);
                expect((error as CLIRuntimeError).message).toContain(
                    'Invalid boolean value "invalid"'
                );
            }
        });

        it("sets a boolean option to true when provided without a value", async () => {
            makeArgv(["build", "--verbose"]);

            let verbose: unknown;

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "verbose",
                    dataType: "boolean"
                })
                .action(async (ctx: CommandContext) => {
                    verbose = ctx.options.get("verbose");
                });

            const app = zexi.cli.createApp("root")
                .command(build);

            await createRunner(app).run();

            expect(verbose).toBe(true);
        });

        it("sets a boolean option to false with --no-<name>", async () => {
            makeArgv(["build", "--no-emit"]);

            let emit: unknown;

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "emit",
                    dataType: "boolean",
                    defaultValue: true
                })
                .action(async (ctx: CommandContext) => {
                    emit = ctx.options.get("emit");
                });

            const app = zexi.cli.createApp("root")
                .command(build);

            await createRunner(app).run();

            expect(emit).toBe(false);
        });

        it("rejects --no-<name> when the declared option is not boolean", async () => {
            makeArgv(["build", "--no-output"]);

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "output",
                    dataType: "string"
                })
                .action(async () => undefined);

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            try {
                await runner.run();
                throw new Error("Expected runner.run() to reject");
            } catch (error) {
                expect(error).toBeInstanceOf(CLIRuntimeError);
                expect((error as CLIRuntimeError).message).toContain('Option "output" can only be used with a boolean option');
            }
        });

        it("warns when unknown options are provided", async () => {
            makeArgv(["build", "--unknown=true"]);

            const warnSpy = spyOn(zexi.terminal, "warn")
                .mockImplementation(async () => undefined);

            const build = zexi.cli.createCommand("build")
                .action(async () => undefined);

            const app = zexi.cli.createApp("root")
                .command(build);

            await createRunner(app).run();

            expect(warnSpy).toHaveBeenCalledTimes(1);
            expect(warnSpy.mock.calls[0][0]).toContain("unknown");
            expect(warnSpy.mock.calls[0][1]).toEqual({
                ansi: false
            });
        });

        it("does not warn about the built-in help option", async () => {
            makeArgv(["build", "--help"]);

            const warnSpy = spyOn(zexi.terminal, "warn")
                .mockImplementation(async () => undefined);

            spyOn(zexi.terminal, "info")
                .mockImplementation(async () => undefined);

            const action = mock(async () => undefined);

            const build = zexi.cli.createCommand("build")
                .action(action);

            const app = zexi.cli.createApp("root")
                .command(build);

            await createRunner(app).run();

            expect(warnSpy).not.toHaveBeenCalled();
            expect(action).not.toHaveBeenCalled();
        });

        it("prints the target help text and skips execution when --help is provided", async () => {
            makeArgv(["build", "--help"]);

            const infoSpy = spyOn(zexi.terminal, "info")
                .mockImplementation(async () => undefined);

            const action = mock(async () => undefined);

            const build = zexi.cli.createCommand("build")
                .action(action);

            const app = zexi.cli.createApp("root")
                .command(build);

            const runner = createRunner(app);

            const result = await runner.run();

            expect(result).toBeUndefined();
            expect(infoSpy).toHaveBeenCalledWith(
                expect.any(String),
                { ansi: false }
            );
            expect(action).not.toHaveBeenCalled();
        });
    });

    describe("Arguments", () => {
        it("passes arguments after -- as positional arguments", async () => {
            makeArgv(["build", "--", "first", "second"]);

            let args: string[] = [];

            const build = zexi.cli.createCommand("build")
                .action(async (ctx: CommandContext) => {
                    args = [...ctx.args.positional];
                });

            const app = zexi.cli.createApp("root").command(build);

            await createRunner(app).run();

            expect(args).toEqual(["first", "second"]);
        });

        it("preserves positional arguments after the option separator", async () => {
            makeArgv(["build", "--count=2", "--", "first", "second"]);

            let args: string[] = [];

            const build = zexi.cli.createCommand("build")
                .option({
                    name: "count",
                    dataType: "number"
                })
                .action(async (ctx: CommandContext) => {
                    args = [...ctx.args.positional];
                });

            const app = zexi.cli.createApp("root")
                .command(build);

            await createRunner(app).run();

            expect(args).toEqual(["first", "second"]);
        });
    });

    describe("Delegation", () => {
        it("executes a command from a delegated application", async () => {
            makeArgv(["target-app", "run"]);

            const runCommand = zexi.cli.createCommand('run', { isDynamic: true }).action(async () => "delegated-result");
            const runApp = zexi.cli.createApp("target-app").command(runCommand);
            const proxiedApp = zexi.cli.createProxy(runApp);

            const app = zexi.cli.createApp("root").proxy(proxiedApp);

            const runner = createRunner(app);

            await expect(runner.run()).resolves.toBe("delegated-result");
            expect(runner.running).toBe(false);
        });

        it("runs the delegated application's onRun before its command action", async () => {
            makeArgv(["target-app", "run"]);

            const events: string[] = [];

            const runCommand = zexi.cli.createCommand("run", { isDynamic: true }).action(async () => { events.push("action:delegated") });
            const runApp = zexi.cli.createApp("target-app").onRun(() => { events.push('run:delegated') }).command(runCommand);
            const proxiedApp = zexi.cli.createProxy(runApp);

            const app = zexi.cli.createApp("root").proxy(proxiedApp);
            const runner = createRunner(app);

            await expect(runner.run()).resolves.toBeUndefined();

            expect(events).toEqual([
                "run:delegated",
                "action:delegated"
            ]);

            expect(runner.running).toBe(false);
        });

        it("does not run the dispatched application's onRun handler", async () => {
            makeArgv(["run"]);

            const events: string[] = [];

            const runCommand = zexi.cli.createCommand("run").action(async () => { events.push("action:dispatched") });
            const runApp = zexi.cli.createApp("target-app").onRun(() => { events.push("run:dispatched") }).command(runCommand);
            const proxiedApp = zexi.cli.createProxy(runApp, "dispatcher");

            const app = zexi.cli.createApp("root").onRun(() => { events.push("run:root") }).proxy(proxiedApp);

            const runner = createRunner(app);

            await expect(runner.run()).resolves.toBeUndefined();

            expect(events).toEqual([
                "run:root",
                "action:dispatched"
            ]);

            expect(runner.running).toBe(false);
        });
    });
});