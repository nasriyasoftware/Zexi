
import zexiTerminal from "@/core/terminal/zexi.terminal";
import StdMocks from "../mocks/std";
import type { ZexiLogLevel } from "@/core/terminal/types";
import type { TerminalEventName, TerminalLogEvent } from "@/core/terminal/events/types";

describe("ZexiTerminal", () => {
    beforeEach(async () => {
        await zexiTerminal.drain();

        zexiTerminal.logLevel = "debug";
        zexiTerminal.includeMetadata = false;

        StdMocks.reset();
    });

    afterEach(async () => {
        await zexiTerminal.drain();
    });

    afterAll(async () => {
        await zexiTerminal.drain();
        StdMocks.reset();
    });

    describe("with()", () => {
        it("creates an independent terminal instance with the supplied configuration", () => {
            const terminal = zexiTerminal.with({
                logLevel: "warn",
                includeMetadata: true
            });

            expect(terminal).not.toBe(zexiTerminal);
            expect(terminal.logLevel).toBe("warn");
            expect(terminal.includeMetadata).toBe(true);
        });

        it("does not modify the original terminal configuration", () => {
            const originalLogLevel = zexiTerminal.logLevel;
            const originalIncludeMetadata = zexiTerminal.includeMetadata;

            zexiTerminal.with({
                logLevel: "error",
                includeMetadata: !originalIncludeMetadata
            });

            expect(zexiTerminal.logLevel).toBe(originalLogLevel);
            expect(zexiTerminal.includeMetadata).toBe(originalIncludeMetadata);
        });
    });

    describe("clear()", () => {
        it("clears the terminal", async () => {
            zexiTerminal.clear();

            await zexiTerminal.drain();

            StdMocks.expect.stdout.clearScreenDown.toHaveBeenCalled();
        });

        it("emits a clear event after clearing the screen", async () => {
            const eventPromise = new Promise<void>(resolve => {
                zexiTerminal.events.once("clear", () => resolve());
            });

            zexiTerminal.clear();

            await eventPromise;

            expect(true).toBe(true);
        });
    });

    describe("events", () => {
        it("emits a level-specific log event", async () => {
            const eventPromise = new Promise<TerminalLogEvent>(resolve => {
                zexiTerminal.events.once("log.info", resolve);
            });

            zexiTerminal.info("Hello", { print: false });

            const event = await eventPromise;

            expect(event.name).toBe("log.info");
            expect(event.level).toBe("info");
        });

        it("emits the general log event", async () => {
            const eventPromise = new Promise<TerminalLogEvent>(resolve => {
                zexiTerminal.events.once("log", resolve);
            });

            zexiTerminal.info("Hello", { print: false });

            const event = await eventPromise;

            expect(event.name).toBe("log.info");
            expect(event.level).toBe("info");
        });

        it("emits the same event object through both log events", async () => {
            let levelEvent: TerminalLogEvent | undefined;

            const generalEventPromise = new Promise<TerminalLogEvent>(resolve => {
                zexiTerminal.events.once("log.info", event => {
                    levelEvent = event;
                });

                zexiTerminal.events.once("log", resolve);
            });

            zexiTerminal.info("Hello", { print: false });

            const generalEvent = await generalEventPromise;

            expect(levelEvent).toBeDefined();
            expect(levelEvent).toBe(generalEvent);
        });

        it("emits frozen log events", async () => {
            const eventPromise = new Promise<TerminalLogEvent>(resolve => {
                zexiTerminal.events.once("log.info", resolve);
            });

            zexiTerminal.info("Hello", { print: false });

            const event = await eventPromise;

            expect(Object.isFrozen(event)).toBe(true);
        });

        it("only invokes once listeners once", async () => {
            const listener = mock();

            zexiTerminal.events.once("log.info", listener);

            const firstEventPromise = new Promise<void>(resolve => {
                zexiTerminal.events.once("log", () => resolve());
            });

            zexiTerminal.info("First", { print: false });

            await firstEventPromise;

            const secondEventPromise = new Promise<void>(resolve => {
                zexiTerminal.events.once("log", () => resolve());
            });

            zexiTerminal.info("Second", { print: false });

            await secondEventPromise;

            expect(listener).toHaveBeenCalledTimes(1);
        });
    });

    describe("logging methods", () => {
        it.each<[ZexiLogLevel, ZexiLogLevel]>([
            ["fatal", "fatal"],
            ["error", "error"],
            ["warn", "warn"],
            ["info", "info"],
            ["debug", "debug"]
        ])("%s emits the correct log level", async (method, level) => {
            const eventName = `log.${level}` as TerminalEventName;

            const eventPromise = new Promise<TerminalLogEvent>(resolve => {
                zexiTerminal.events.once(eventName, resolve);
            });

            zexiTerminal[method]("Hello", { print: false });

            const event = await eventPromise;

            expect(event.level).toBe(level);
        });

        it("does not print when print is false", async () => {
            zexiTerminal.info("Hello", { print: false });

            await zexiTerminal.drain();

            StdMocks.expect.stdout.write.toNot.haveBeenCalled();
        });

        it("prints when printing is enabled", async () => {
            zexiTerminal.info("Hello");

            await zexiTerminal.drain();

            StdMocks.expect.stdout.write.tohaveBeenCalled();
        });

        it("prints messages at or above the configured log level", async () => {
            zexiTerminal.logLevel = "warn";

            zexiTerminal.error("Error");
            zexiTerminal.fatal("Fatal");

            await zexiTerminal.drain();

            StdMocks.expect.stdout.write.tohaveBeenCalled();
        });

        it("does not print messages below the configured log level", async () => {
            zexiTerminal.logLevel = "warn";

            zexiTerminal.info("Info");

            await zexiTerminal.drain();

            StdMocks.expect.stdout.write.toNot.haveBeenCalled();
        });

        it("still emits messages below the configured log level", async () => {
            zexiTerminal.logLevel = "warn";

            const eventPromise = new Promise<TerminalLogEvent>(resolve => {
                zexiTerminal.events.once("log.info", resolve);
            });

            zexiTerminal.info("Info");

            const event = await eventPromise;

            expect(event.level).toBe("info");
            StdMocks.expect.stdout.write.toNot.haveBeenCalled();
        });
    });

    describe("log options", () => {
        it("does not print when print is false", async () => {
            const eventPromise = new Promise<TerminalLogEvent>(resolve => {
                zexiTerminal.events.once("log.info", resolve);
            });

            zexiTerminal.info("Hello", { print: false });

            const event = await eventPromise;

            await zexiTerminal.drain();

            expect(event.level).toBe("info");
            StdMocks.expect.stdout.write.toNot.haveBeenCalled();
        });

        it("captures a stack trace when trace is enabled", async () => {
            const eventPromise = new Promise<TerminalLogEvent>(resolve => {
                zexiTerminal.events.once("log.info", resolve);
            });

            zexiTerminal.info("Hello", {
                trace: true,
                print: false
            });

            const event = await eventPromise;

            expect(event.trace?.original).toBeArray();
            expect(event.trace?.original.length).toBeGreaterThan(0);
            expect(event.trace?.printable).toBeString();
        });

        it("does not capture a stack trace by default", async () => {
            const eventPromise = new Promise<TerminalLogEvent>(resolve => {
                zexiTerminal.events.once("log.info", resolve);
            });

            zexiTerminal.info("Hello", { print: false });

            const event = await eventPromise;

            expect(event.trace).toBeUndefined();
        });
    });
});