import { spyOn } from "bun:test";
import interception from "@/core/terminal/io/output/interception/interception.controller";
import streams from "@/core/terminal/io/shared/streams/streams";

describe.serial("ProcessStdInterception", () => {
    it("does not install or activate when a writer was not captured", () => {
        const wasInstalled = interception.installed;
        const wasActive = interception.intercepting;
        interception.uninstall();
        const outputWrite = streams.output.write;
        const errorWrite = streams.error.write;
        const check = spyOn(streams, "hasCapturedMethod").mockReturnValue(false);

        try {
            expect(() => { interception.intercepting = true; }).toThrow("Cannot install interception");
            expect(interception.installed).toBe(false);
            expect(interception.intercepting).toBe(false);
            expect(streams.output.write).toBe(outputWrite);
            expect(streams.error.write).toBe(errorWrite);
        } finally {
            check.mockRestore();
            if (wasInstalled) {
                interception.intercepting = true;
                if (!wasActive) interception.intercepting = false;
            }
        }
    });

    it("installs and uninstalls idempotently", () => {
        const wasInstalled = interception.installed;
        const wasActive = interception.intercepting;
        interception.uninstall();
        const original = streams.output.write;
        try {
            interception.intercepting = true;
            const installed = streams.output.write;
            expect(installed).not.toBe(original);
            interception.intercepting = true;
            expect(streams.output.write).toBe(installed);
            interception.uninstall();
            interception.uninstall();
            expect(streams.output.write).toBe(original);
        } finally {
            interception.uninstall();
            if (wasInstalled) {
                interception.intercepting = true;
                if (!wasActive) interception.intercepting = false;
            }
        }
    });

    it.each(["stdout", "stderr"] as const)("rejects a missing %s writer", stream => {
        const installed = interception.installed;
        const active = interception.intercepting;
        interception.uninstall();
        const original = streams.hasCapturedMethod.bind(streams);
        const check = spyOn(streams, "hasCapturedMethod").mockImplementation((name, method) =>
            name === stream && method === "write" ? false : original(name, method)
        );
        const out = streams.output.write;
        const err = streams.error.write;
        try {
            expect(() => { interception.intercepting = true; }).toThrow();
            expect(interception.installed).toBe(false);
            expect(interception.intercepting).toBe(false);
            expect(streams.output.write).toBe(out);
            expect(streams.error.write).toBe(err);
        } finally {
            check.mockRestore();
            if (installed) {
                interception.intercepting = true;
                if (!active) interception.intercepting = false;
            }
        }
    });

    it("installs and restores captured methods and console", () => {
        const installed = interception.installed;
        const active = interception.intercepting;
        interception.uninstall();
        const out = streams.output;
        const err = streams.error;
        const methods = ["write", "cursorTo", "clearLine", "clearScreenDown", "moveCursor"] as const;
        const originals = [out, err].map(stream => methods.map(method => stream[method]));
        const originalConsole = globalThis.console;
        try {
            interception.intercepting = true;
            for (const [index, stream] of [out, err].entries()) {
                for (const [key, method] of methods.entries()) {
                    if (typeof originals[index][key] === "function") {
                        expect(stream[method]).not.toBe(originals[index][key]);
                    }
                }
            }
            expect(globalThis.console).not.toBe(originalConsole);
            interception.uninstall();
            for (const [index, stream] of [out, err].entries()) {
                for (const [key, method] of methods.entries()) {
                    expect(stream[method]).toBe(originals[index][key]);
                }
            }
            expect(globalThis.console).toBe(originalConsole);
        } finally {
            interception.uninstall();
            if (installed) {
                interception.intercepting = true;
                if (!active) interception.intercepting = false;
            }
        }
    });

    it("leaves optional uncaptured methods alone", () => {
        const installed = interception.installed;
        const active = interception.intercepting;
        interception.uninstall();
        const original = streams.hasCapturedMethod.bind(streams);
        const cursor = streams.output.cursorTo;
        const check = spyOn(streams, "hasCapturedMethod").mockImplementation((stream, method) =>
            stream === "stdout" && method === "cursorTo" ? false : original(stream, method)
        );
        try {
            interception.intercepting = true;
            expect(streams.output.cursorTo).toBe(cursor);
        } finally {
            interception.uninstall();
            check.mockRestore();
            if (installed) {
                interception.intercepting = true;
                if (!active) interception.intercepting = false;
            }
        }
    });

    it("disables and re-enables without reinstalling or duplicating signal handlers", () => {
        const installed = interception.installed;
        const active = interception.intercepting;
        interception.uninstall();
        const counts = [process.listenerCount("SIGINT"), process.listenerCount("SIGTERM")];
        try {
            interception.intercepting = true;
            const writer = streams.output.write;
            expect(process.listenerCount("SIGINT")).toBe(counts[0] + 1);
            expect(process.listenerCount("SIGTERM")).toBe(counts[1] + 1);
            interception.intercepting = false;
            expect(interception.installed).toBe(true);
            expect(interception.intercepting).toBe(false);
            expect(streams.output.write).toBe(writer);
            expect(process.listenerCount("SIGINT")).toBe(counts[0]);
            expect(process.listenerCount("SIGTERM")).toBe(counts[1]);
            interception.intercepting = true;
            interception.intercepting = true;
            expect(streams.output.write).toBe(writer);
            expect(process.listenerCount("SIGINT")).toBe(counts[0] + 1);
            interception.uninstall();
            expect(process.listenerCount("SIGINT")).toBe(counts[0]);
            expect(process.listenerCount("SIGTERM")).toBe(counts[1]);
        } finally {
            interception.uninstall();
            if (installed) {
                interception.intercepting = true;
                if (!active) interception.intercepting = false;
            }
        }
    });

    it("rejects non-boolean activation values", () => {
        expect(() => { interception.intercepting = "yes" as never; }).toThrow(TypeError);
    });
});
