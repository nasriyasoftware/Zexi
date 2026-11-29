import terminalIO, { ZexiTerminalIO } from "@/core/terminal/io";
import StdMocks from "../../mocks/std";
import { TerminalSizeDetector } from "@/core/terminal/io/shared/size.detector";

const instance = new ZexiTerminalIO();

describe.serial("ZexiTerminalIO", () => {
    beforeEach(() => {
        StdMocks.reset();
    });

    it("exports a shared process-wide coordinator", async () => {
        const { default: importedTerminalIO } = await import("@/core/terminal/io");

        expect(importedTerminalIO).toBe(terminalIO);
        expect(terminalIO).toBeInstanceOf(ZexiTerminalIO);
    });

    it("composes the shared input and output modules", () => {
        expect(instance.input).toBe(terminalIO.input);
        expect(instance.output).toBe(terminalIO.output);
    });

    it("starts uninitialized and not ready", () => {
        expect(instance.initialized).toBe(false);
        expect(instance.isReady).toBe(false);
    });

    it("defaults the initial cursor to row one, column one", () => {
        expect(instance.initialCursor).toEqual({
            row: 1,
            column: 1,
        });
    });

    it("exposes dimensions from the configured output stream", () => {
        expect(instance.width).toBe(StdMocks.stdout.columns ?? 80);
        expect(instance.height).toBe(StdMocks.stdout.rows ?? 24);
    });

    it("reports TTY status only when stdin, stdout, and stderr are TTYs", () => {
        expect(instance.isTTY).toBe(true);

        for (const stream of [StdMocks.stdin, StdMocks.stdout, StdMocks.stderr]) {
            stream.isTTY = false;

            expect(instance.isTTY).toBe(false);
            expect(instance.state).toBe("Disabled");

            stream.isTTY = true;
        }

        expect(instance.isTTY).toBe(true);
    });

    it("exposes the screen initialization lifecycle", () => {
        expect(terminalIO.initState).toBe("STANDBY");
    });

    it("initializes once, captures the cursor, and flushes buffered output", async () => {
        const cursorPosition = spyOn(terminalIO.input.query, "cursorPosition")
            .mockResolvedValue({ row: 12, column: 34 });
        const sizeDetector = spyOn(TerminalSizeDetector.prototype, "run")
            .mockResolvedValue(undefined);

        try {
            expect(terminalIO.initialized).toBe(false);
            expect(terminalIO.isReady).toBe(false);

            terminalIO.output.queue("buffered stdout");
            terminalIO.output.queue("buffered stderr", { isError: true });

            StdMocks.expect.stdout.write.toNot.haveBeenCalledWith("buffered stdout");
            StdMocks.expect.stderr.write.toNot.haveBeenCalledWith("buffered stderr");

            await terminalIO.initialize();

            expect(terminalIO.initialized).toBe(true);
            expect(terminalIO.isReady).toBe(true);
            expect(terminalIO.initialCursor).toEqual({ row: 12, column: 34 });
            expect(terminalIO.initState).toBe("READY");
            expect(terminalIO.state).toBe("Original");
            expect(cursorPosition).toHaveBeenCalledTimes(2);
            expect(sizeDetector).toHaveBeenCalledTimes(1);
            StdMocks.expect.stdout.write.toHaveBeenCalledWith("buffered stdout");
            StdMocks.expect.stderr.write.toHaveBeenCalledWith("buffered stderr");

            await terminalIO.initialize();

            expect(cursorPosition).toHaveBeenCalledTimes(2);
            expect(sizeDetector).toHaveBeenCalledTimes(1);

            terminalIO.output.queue("immediate stdout");
            StdMocks.expect.stdout.write.toHaveBeenCalledWith("immediate stdout");
        } finally {
            cursorPosition.mockRestore();
            sizeDetector.mockRestore();
        }
    });
});
