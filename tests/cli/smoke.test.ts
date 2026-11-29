import zexi from "@/zexi";
import StdMocks from "../mocks/std";

describe("Zexi CLI Smoke Tests", () => {
    beforeEach(() => {
        StdMocks.reset();
    });

    afterEach(() => {
        mock.restore();
    });

    // ---------------------------
    // SEEN HANDLERS
    // ---------------------------

    it("runs seen handlers in ancestor-to-descendant order", async () => {
        const calls: string[] = [];

        const app = zexi.cli.createApp("app");

        app.command(
            zexi.cli.createCommand("a")
                .onSeen(() => calls.push("a"))
                .command(
                    zexi.cli.createCommand("b")
                        .onSeen(() => calls.push("b"))
                        .action(() => { })
                )
        );

        setArgv("a b");

        await app.run();

        expect(calls).toEqual([
            "a",
            "b"
        ]);
    });

    // ---------------------------
    // ROOT
    // ---------------------------

    it("runs the root lifecycle, middleware, and action", async () => {
        const app = createTestApp();

        setArgv("");

        const res = await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("root onRun");
        StdMocks.expect.stdout.write.toHaveBeenCalledWith("middleware hit");
        StdMocks.expect.stdout.write.toHaveBeenCalledWith("root action");

        expect(res).toBe("root-result");
    });

    it("does not run root middleware when a subcommand is selected", async () => {
        const app = createTestApp();

        setArgv("version");

        await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("onSeen: version");
        StdMocks.expect.stdout.write.toNot.haveBeenCalledWith("middleware hit");
    });

    // ---------------------------
    // VERSION COMMAND
    // ---------------------------

    it("runs the version command with its default option", async () => {
        const app = createTestApp();

        setArgv("version");

        const res = await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("onSeen: version");
        StdMocks.expect.stdout.write.toHaveBeenCalledWith("text-output");

        expect(res).toBe("1.0.0");
    });

    it("runs the version command with a long option", async () => {
        const app = createTestApp();

        setArgv("version --output=json");

        const res = await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("onSeen: version");
        StdMocks.expect.stdout.write.toHaveBeenCalledWith("json-output");

        expect(res).toEqual({
            version: "1.0.0"
        });
    });

    it("runs the version command with a short option", async () => {
        const app = createTestApp();

        setArgv("version -o json");

        const res = await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("onSeen: version");
        StdMocks.expect.stdout.write.toHaveBeenCalledWith("json-output");

        expect(res).toEqual({
            version: "1.0.0"
        });
    });

    it("runs the version command through its alias", async () => {
        const app = createTestApp();

        setArgv("v");

        const res = await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("onSeen: version");
        StdMocks.expect.stdout.write.toHaveBeenCalledWith("text-output");

        expect(res).toBe("1.0.0");
    });

    // ---------------------------
    // DELEGATION
    // ---------------------------

    it("delegates execution to the target app", async () => {
        const app = createTestApp();

        setArgv("pkgs install react");

        const res = await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("pkgApp onRun");
        StdMocks.expect.stdout.write.toHaveBeenCalledWith("Packages: react");

        expect(res).toEqual({
            installed: ["react"],
            source: "npm",
            saveDev: false
        });
    });

    it("passes options to a delegated command", async () => {
        const app = createTestApp();

        setArgv("pkgs install react -d --source=github");

        const res = await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("Packages: react");

        expect(res).toEqual({
            installed: ["react"],
            source: "github",
            saveDev: true
        });
    });

    it("passes multiple packages to a delegated dynamic command", async () => {
        const app = createTestApp();

        setArgv("pkgs install react vue svelte");

        const res = await app.run() as { installed: string[]; };
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith(
            "Packages: react, vue, svelte"
        );

        expect(res.installed).toEqual([
            "react",
            "vue",
            "svelte"
        ]);
    });

    it("supports a delegated dynamic command without packages", async () => {
        const app = createTestApp();

        setArgv("pkgs install");

        const res = await app.run() as { installed: string[]; };
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("No packages");

        expect(res.installed).toEqual([]);
    });

    it("preserves remaining arguments during delegation", async () => {
        const app = createTestApp();

        setArgv("pkgs install react vue -- --flag");

        const res = await app.run() as { installed: string[]; };
        await zexi.terminal.drain();

        expect(res.installed).toEqual([
            "react",
            "vue",
            "--flag"
        ]);
    });

    it("propagates a delegated command's return value", async () => {
        const app = createTestApp();

        setArgv("pkgs install react");

        const res = await app.run();
        await zexi.terminal.drain();

        expect(res).toEqual({
            installed: ["react"],
            source: "npm",
            saveDev: false
        });
    });

    // ---------------------------
    // TERMINATION
    // ---------------------------

    it("terminates execution when middleware returns a user error", async () => {
        const app = createTestApp();

        setArgv("--fail");

        const res = await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toHaveBeenCalledWith("middleware hit");
        StdMocks.expect.stdout.write.toNot.haveBeenCalledWith("root action");

        expect(res).toBeUndefined();
    });

    it("stops execution when middleware terminates successfully", async () => {
        const app = zexi.cli.createApp("test")
            .use(async (_ctx, terminate) => {
                terminate({
                    ok: true,
                    message: "Stopped early"
                });
            })
            .action(async () => {
                zexi.terminal.info("should not run");
            });

        setArgv("");

        const res = await app.run();
        await zexi.terminal.drain();

        StdMocks.expect.stdout.write.toNot.haveBeenCalledWith("should not run");

        expect(res).toBeUndefined();
    });

    // ---------------------------
    // OPTIONS / PARSING
    // ---------------------------

    it("supports a boolean flag without an explicit value", async () => {
        const app = createTestApp();

        setArgv("pkgs install react -d");

        const res = await app.run() as { saveDev: boolean; };
        await zexi.terminal.drain();

        expect(res.saveDev).toBe(true);
    });

    it("stops option parsing after --", async () => {
        const app = createTestApp();

        setArgv("pkgs install -- --not-an-option file.txt");

        const res = await app.run() as { installed: string[]; };
        await zexi.terminal.drain();

        expect(res.installed).toContain("--not-an-option");
        expect(res.installed).toContain("file.txt");
    });

    it("warns about unknown options", async () => {
        const app = createTestApp();

        setArgv("version --unknown=123");

        const warnSpy = spyOn(zexi.terminal, "warn")
            .mockImplementation(() => undefined);

        await app.run();
        await zexi.terminal.drain();

        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(warnSpy.mock.calls[0][0]).toEqual(
            expect.stringContaining("unknown")
        );
    });

    it("rejects an invalid boolean value", async () => {
        const app = createTestApp();

        setArgv("--fail=maybe");

        await expect(app.run()).rejects.toThrow();
    });

    it("rejects an invalid number option", async () => {
        const app = zexi.cli.createApp("test")
            .command(
                zexi.cli.createCommand("run")
                    .option({
                        name: "port",
                        dataType: "number",
                        required: true
                    })
                    .action(() => { })
            );

        setArgv("run --port=abc");

        await expect(
            app.run()
        ).rejects.toThrow(
            "Invalid number value"
        );
    });

    it("rejects a missing required option", async () => {
        const app = zexi.cli.createApp("test")
            .command(
                zexi.cli.createCommand("deploy")
                    .option({
                        name: "env",
                        dataType: "string",
                        required: true
                    })
                    .action(() => { })
            );

        setArgv("deploy");

        await expect(
            app.run()
        ).rejects.toThrow(
            'Option "env" is required'
        );
    });

    it("uses the last explicitly named option", async () => {
        const app = createTestApp();

        setArgv("version --output=text --output=json");

        const res = await app.run();
        await zexi.terminal.drain();

        expect(res).toEqual({
            version: "1.0.0"
        });
    });

    it("prioritizes an explicit option over a later abbreviation", async () => {
        const app = createTestApp();

        setArgv("version --output=json -o text");

        const res = await app.run();
        await zexi.terminal.drain();

        expect(res).toEqual({
            version: "1.0.0"
        });
    });

    it("uses the last abbreviation when no explicit option is supplied", async () => {
        const app = createTestApp();

        setArgv("version -o text -o json");

        const res = await app.run();
        await zexi.terminal.drain();

        expect(res).toEqual({
            version: "1.0.0"
        });
    });

    it("prioritizes an explicit option over multiple later abbreviations", async () => {
        const app = createTestApp();

        setArgv("version --output=json -o text -o xml");

        const res = await app.run();
        await zexi.terminal.drain();

        expect(res).toEqual({
            version: "1.0.0"
        });
    });

    // ---------------------------
    // ERROR PROPAGATION
    // ---------------------------

    it("propagates system errors from middleware", async () => {
        const app = zexi.cli.createApp("err")
            .use(async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "error",
                    error: new Error("boom")
                });
            });

        setArgv("");

        await expect(
            app.run()
        ).rejects.toThrow("boom");
    });
});

function setArgv(input: string) {
    process.argv = [
        "node",
        "test",
        ...input.split(" ").filter(Boolean)
    ];
}

function createTestApp() {
    const pkgApp = zexi.cli.createApp("pkgs")
        .command(
            zexi.cli.createCommand("install", {
                isDynamic: true
            })
                .aliases(["i", "ins"])
                .option([
                    {
                        name: "source",
                        abbrev: "s",
                        dataType: "string",
                        defaultValue: "npm"
                    },
                    {
                        name: "save-dev",
                        abbrev: "d",
                        dataType: "boolean",
                        defaultValue: false
                    }
                ])
                .action(async ctx => {
                    const source = ctx.options.get("source");
                    const saveDev = ctx.options.get("save-dev");

                    const pkgs = ctx.args.all;

                    if (pkgs.length > 0) {
                        zexi.terminal.info(
                            `Packages: ${pkgs.join(", ")}`
                        );
                    } else {
                        zexi.terminal.info("No packages");
                    }

                    return {
                        installed: pkgs,
                        source,
                        saveDev
                    };
                })
        )
        .onRun(async () => {
            zexi.terminal.info("pkgApp onRun");
        });

    const app = zexi.cli.createApp("my-cli")
        .onRun(async () => {
            zexi.terminal.info("root onRun");
        });

    app.option({
        name: "fail",
        dataType: "boolean",
        defaultValue: false
    });

    app.command(
        zexi.cli.createCommand("version")
            .aliases("v")
            .option({
                name: "output",
                abbrev: "o",
                dataType: "string",
                defaultValue: "text"
            })
            .onSeen(async () => {
                zexi.terminal.info("onSeen: version");
            })
            .action(async ctx => {
                const out = ctx.options.get("output");

                if (out === "json") {
                    zexi.terminal.info("json-output");

                    return {
                        version: "1.0.0"
                    };
                }

                if (out === "text") {
                    zexi.terminal.info("text-output");

                    return "1.0.0";
                }

                throw new Error(
                    `Unknown output type: ${out}`
                );
            })
    );

    app.proxy(
        zexi.cli.createProxy(pkgApp)
    );

    app.action(async () => {
        zexi.terminal.info("root action");

        return "root-result";
    });

    app.use(async (ctx, terminate) => {
        zexi.terminal.info("middleware hit");

        if (
            ctx.options.has("fail") &&
            ctx.options.get("fail") === true
        ) {
            return terminate({
                ok: false,
                reason: "user_error",
                message: "Forced failure"
            });
        }
    });

    return app;
}