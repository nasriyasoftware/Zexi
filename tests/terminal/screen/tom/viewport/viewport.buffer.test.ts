import ViewportBuffer from "@/core/terminal/screen/tom/viewport/viewport.buffer";
import terminalIO from "@/core/terminal/io";
import type { TerminalIOEvents } from "@/core/terminal/io";

describe("ViewportBuffer", () => {
    let height = 4;
    let resize: () => void;
    const heightDescriptor = Object.getOwnPropertyDescriptor(terminalIO, "height");

    beforeEach(() => {
        height = 4;
        Object.defineProperty(terminalIO, "height", { configurable: true, get: () => height });
        spyOn(terminalIO.events, "on").mockImplementation((_event, handler) => {
            const onResize = handler as TerminalIOEvents["resize"];

            resize = () => onResize({ width: 80, height });
            return undefined as never;
        });
        spyOn(terminalIO.output, "cursorTo").mockReturnValue(true);
        spyOn(terminalIO.output, "clearLine").mockReturnValue(true);
        spyOn(terminalIO.output, "write").mockReturnValue(true);
    });

    afterEach(() => {
        mock.restore();
        if (heightDescriptor) Object.defineProperty(terminalIO, "height", heightDescriptor);
        else Reflect.deleteProperty(terminalIO, "height");
    });

    it("tracks changed rows and writes them in order", () => {
        const buffer = new ViewportBuffer();
        expect(buffer.size).toBe(0);
        buffer.updateRow({ row: 2, text: "hello", isError: true });
        expect(buffer.size).toBe(1);
        expect(terminalIO.output.cursorTo).toHaveBeenCalledWith(0, 2);
        expect(terminalIO.output.clearLine).toHaveBeenCalledWith(-1);
        expect(terminalIO.output.write).toHaveBeenCalledWith("hello", { isError: true });
        const cursor = terminalIO.output.cursorTo as ReturnType<typeof spyOn>;
        const clear = terminalIO.output.clearLine as ReturnType<typeof spyOn>;
        const write = terminalIO.output.write as ReturnType<typeof spyOn>;
        expect(cursor.mock.invocationCallOrder[0]).toBeLessThan(clear.mock.invocationCallOrder[0]);
        expect(clear.mock.invocationCallOrder[0]).toBeLessThan(write.mock.invocationCallOrder[0]);
    });

    it("skips unchanged text and writes changes", () => {
        const buffer = new ViewportBuffer();
        buffer.updateRow({ row: 0, text: "a" });
        buffer.updateRow({ row: 0, text: "a" });
        expect(terminalIO.output.write).toHaveBeenCalledTimes(1);
        buffer.updateRow({ row: 0, text: "b" });
        expect(terminalIO.output.write).toHaveBeenCalledTimes(2);
        expect(buffer.size).toBe(1);
    });

    it("clears tracked rows without touching untracked or already empty rows", () => {
        const buffer = new ViewportBuffer();
        buffer.clearIfTracked(1);
        expect(terminalIO.output.write).not.toHaveBeenCalled();
        buffer.updateRow({ row: 1, text: "text" });
        buffer.clearIfTracked(1);
        buffer.clearIfTracked(1);
        expect(terminalIO.output.write).toHaveBeenCalledTimes(2);
        expect(terminalIO.output.write).toHaveBeenLastCalledWith("", { isError: undefined });
        expect(buffer.size).toBe(1);
    });

    it("invalidates rows on reset", () => {
        const buffer = new ViewportBuffer();
        buffer.updateRow({ row: 0, text: "a" });
        buffer.updateRow({ row: 3, text: "" });
        height = 2;
        buffer.reset();
        expect(buffer.size).toBe(0);
        buffer.updateRow({ row: 0, text: "a" });
        expect(terminalIO.output.write).toHaveBeenCalledTimes(3);
    });

    it("invalidates rows when the terminal grows or shrinks", () => {
        const buffer = new ViewportBuffer();
        buffer.updateRow({ row: 0, text: "a" });
        height = 6;
        resize();
        expect(buffer.size).toBe(0);
        buffer.updateRow({ row: 5, text: "last" });
        height = 2;
        resize();
        expect(buffer.size).toBe(0);
        buffer.updateRow({ row: 0, text: "a" });
        expect(terminalIO.output.write).toHaveBeenCalledTimes(3);
    });

    it("shifts cached rows up without terminal writes", () => {
        const buffer = new ViewportBuffer();
        buffer.updateRow({ row: 0, text: "a" });
        buffer.updateRow({ row: 1, text: "" });
        buffer.updateRow({ row: 2, text: "c" });
        buffer.shiftUp(1);
        expect(buffer.size).toBe(2);
        buffer.updateRow({ row: 0, text: "" });
        buffer.updateRow({ row: 1, text: "c" });
        expect(terminalIO.output.write).toHaveBeenCalledTimes(3);
        buffer.clearIfTracked(3);
        expect(terminalIO.output.write).toHaveBeenCalledTimes(3);
    });

    it("handles zero, negative and excessive shifts", () => {
        const buffer = new ViewportBuffer();
        buffer.updateRow({ row: 0, text: "a" });
        buffer.shiftUp(-1);
        buffer.shiftUp(0);
        expect(buffer.size).toBe(1);
        buffer.shiftUp(20);
        expect(buffer.size).toBe(0);
        expect(terminalIO.output.write).toHaveBeenCalledTimes(1);
    });

    it("records the row before an IO failure and redraws after reset", () => {
        const buffer = new ViewportBuffer();
        (terminalIO.output.write as ReturnType<typeof spyOn>).mockImplementationOnce(() => { throw new Error("write failed"); });
        expect(() => buffer.updateRow({ row: 0, text: "a" })).toThrow("write failed");
        expect(buffer.size).toBe(1);
        buffer.updateRow({ row: 0, text: "a" });
        expect(terminalIO.output.write).toHaveBeenCalledTimes(1);
        buffer.reset();
        buffer.updateRow({ row: 0, text: "a" });
        expect(terminalIO.output.write).toHaveBeenCalledTimes(2);
    });
});
