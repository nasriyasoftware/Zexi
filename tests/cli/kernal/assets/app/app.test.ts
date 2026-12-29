import zexi from "../../../../../src/index";
import { ZexiCLICommand } from "../../../../../src/core/cli/kernal/assets/commands/index";
import { ZexiCommandSymbol } from "../../../../../src/core/cli/kernal/assets/keys";
import type { CLICommandMiddlewareHandler, CLIAppHandler } from "../../../../../src/core/cli/kernal/assets/commands/core/types";

describe("ZexiApp", () => {
    const originalArgv = process.argv;

    afterEach(() => {
        process.argv = [...originalArgv];
    });

    /**
     * ---------------------------------------------------------------------
     * 🔷 CONSTRUCTION
     * ---------------------------------------------------------------------
     */
    describe("construction", () => {
        it("creates an application with the supplied name", () => {
            const app = zexi.cli.createApp("tool");

            expect(app.name).toBe("tool");
        });

        it("normalizes the application name", () => {
            const app = zexi.cli.createApp("CLI-Tool");

            expect(app.name).toBe("cli-tool");
        });

        it("uses the default name when the supplied name is empty", () => {
            const app = zexi.cli.createApp("");

            expect(app.name).toBe("zexi");
        });

        it("uses the supplied description", () => {
            const app = zexi.cli.createApp("tool", "A test application");
            const command = ZexiCLICommand.accessCMD(app, ZexiCommandSymbol)!;

            expect(command.description).toBe("A test application");
        });

        it("uses the default description when none is supplied", () => {
            const app = zexi.cli.createApp("tool");
            const command = ZexiCLICommand.accessCMD(app, ZexiCommandSymbol)!;

            expect(command.description).toBe("A command line tool built with Zexi");
        });

        it("uses the default description when an empty description is supplied", () => {
            const app = zexi.cli.createApp("tool", "");
            const command = ZexiCLICommand.accessCMD(app, ZexiCommandSymbol)!;

            expect(command.description).toBe("A command line tool built with Zexi");
        });
    });

    /**
     * ---------------------------------------------------------------------
     * 🔷 APPLICATION HANDLERS
     * ---------------------------------------------------------------------
     */
    describe("onRun", () => {
        it("registers an application handler", async () => {
            process.argv = ["node", "test"];

            const app = zexi.cli.createApp("tool");
            let called = false;

            const handler: CLIAppHandler = () => {
                called = true;
            };

            app.onRun(handler);

            await app.run();

            expect(called).toBe(true);
        });

        it("returns the application instance", () => {
            const app = zexi.cli.createApp("tool");
            const handler: CLIAppHandler = () => { };

            expect(app.onRun(handler)).toBe(app);
        });

        it("runs the application handler when a subcommand is executed", async () => {
            process.argv = ["node", "test", "build"];

            const app = zexi.cli.createApp("tool");
            const events: string[] = [];

            const build = zexi.cli.createCommand("build")
                .action(() => {
                    events.push("build");
                });

            app.onRun(() => {
                events.push("app");
            });

            app.command(build);

            await app.run();

            expect(events).toContain("app");
            expect(events).toContain("build");
        });

        it("does not replace the root application action", async () => {
            process.argv = ["node", "test"];

            const app = zexi.cli.createApp("tool");
            const events: string[] = [];

            app.onRun(() => {
                events.push("onRun");
            });

            app.action(() => {
                events.push("action");
            });

            await app.run();

            expect(events).toContain("onRun");
            expect(events).toContain("action");
        });

        it("does not execute the root action when a subcommand is selected", async () => {
            process.argv = ["node", "test", "build"];

            const app = zexi.cli.createApp("tool");
            const events: string[] = [];

            const build = zexi.cli.createCommand("build")
                .action(() => {
                    events.push("build");
                });

            app.action(() => {
                events.push("root");
            });

            app.command(build);

            await app.run();

            expect(events).toContain("build");
            expect(events).not.toContain("root");
        });
    });

    /**
     * ---------------------------------------------------------------------
     * 🔷 MIDDLEWARE
     * ---------------------------------------------------------------------
     */
    describe("middleware", () => {
        it("prevents duplicate middleware registration", async () => {
            const app = zexi.cli.createApp("tool");

            let count = 0;

            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                count++;
                terminate({ ok: true });
            };

            app.use(middleware);
            app.use(middleware);

            process.argv = ["node", "test"];

            await app.run();

            expect(count).toBe(1);
        });

        it("throws when registering a non-function middleware", () => {
            const app = zexi.cli.createApp("tool");

            expect(() => {
                app.use("bad" as never);
            }).toThrow("Expected handler to be a function, but got string");
        });

        it("runs middleware before the root action", async () => {
            process.argv = ["node", "test"];

            const app = zexi.cli.createApp("tool");
            const events: string[] = [];

            app.action(() => {
                events.push("action");
                return "done";
            });

            app.use(async () => {
                events.push("middleware");
            });

            const result = await app.run();

            expect(events).toEqual(["middleware", "action"]);
            expect(result).toBe("done");
        });

        it("runs the subcommand's middleware when a subcommand is executed", async () => {
            process.argv = ["node", "test", "build"];

            const app = zexi.cli.createApp("tool");
            const events: string[] = [];

            const build = zexi.cli.createCommand("build")
                .use(async () => {
                    events.push("middleware");
                })
                .action(() => {
                    events.push("build");
                });

            app.use(async () => {
                events.push("app middleware");
            });

            app.command(build);

            await app.run();

            expect(events).toEqual(["middleware", "build"]);
        });
    });

    /**
     * ---------------------------------------------------------------------
     * 🔷 EXECUTION
     * ---------------------------------------------------------------------
     */
    describe("run", () => {
        it("returns the root action result", async () => {
            process.argv = ["node", "test"];

            const app = zexi.cli.createApp("tool");

            app.action(async () => {
                return { ok: true, value: 123 };
            });

            const result = await app.run();

            expect(result).toEqual({ ok: true, value: 123 });
        });

        it("returns the subcommand action result", async () => {
            process.argv = ["node", "test", "build"];

            const app = zexi.cli.createApp("tool");

            const build = zexi.cli.createCommand("build")
                .action(() => {
                    return { command: "build" };
                });

            app.command(build);

            const result = await app.run();

            expect(result).toEqual({ command: "build" });
        });

        it("propagates errors thrown by the root action", async () => {
            process.argv = ["node", "test"];

            const app = zexi.cli.createApp("tool");
            const error = new Error("Action failed");

            app.action(() => {
                throw error;
            });

            expect(app.run()).rejects.toThrow("Action failed");
        });
    });
});