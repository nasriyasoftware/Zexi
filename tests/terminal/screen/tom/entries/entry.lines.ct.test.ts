import EntryLinesController from "@/core/terminal/screen/tom/entries/entry.lines.ct";
import terminalIO from "@/core/terminal/io";

const descriptor = Object.getOwnPropertyDescriptor(terminalIO, "width");

describe("EntryLinesController", () => {
    beforeEach(() => setWidth(3));
    afterEach(() => {
        if (descriptor) Object.defineProperty(terminalIO, "width", descriptor);
        else Reflect.deleteProperty(terminalIO, "width");
    });

    it("starts empty and wraps content at the terminal width", () => {
        const id = Symbol();
        const controller = new EntryLinesController(id, 5);
        expect(controller.lines).toHaveLength(0);
        expect(controller.startsAt).toBe(5);
        controller.update("abcdefg");
        expect(controller.lines.map(line => line.text)).toEqual(["abc", "def", "g"]);
        expect(controller.lines.map(line => line.number)).toEqual([1, 2, 3]);
        expect(controller.lines.every(line => line.entryId === id)).toBe(true);
    });

    it("preserves empty newline segments and replaces lines in place", () => {
        const controller = new EntryLinesController(Symbol(), 1);
        const lines = controller.lines;
        controller.update("\na\n\n");
        expect(lines.map(line => line.text)).toEqual(["", "a", "", ""]);
        const previous = lines[1];
        controller.update("a");
        expect(controller.lines).toBe(lines);
        expect(lines).toHaveLength(1);
        expect(lines[0]).not.toBe(previous);
        controller.update("");
        expect(lines.map(line => line.text)).toEqual([""]);
    });

    it("keeps ANSI sequences intact and restores styling across rows", () => {
        const controller = new EntryLinesController(Symbol(), 1);
        controller.update("\x1b[31mabcdef\x1b[0m");
        expect(controller.lines.map(line => line.text)).toEqual([
            "\x1b[31mabc\x1b[0m", "\x1b[31mdef\x1b[0m"
        ]);
        expect(controller.lines.map(line => line.width)).toEqual([3, 3]);
    });

    it("wraps by columns without splitting graphemes", () => {
        const controller = new EntryLinesController(Symbol(), 1);
        controller.update("a中😀e\u0301");
        expect(controller.lines.map(line => line.text)).toEqual(["a中", "😀e\u0301"]);
        expect(controller.lines.map(line => line.width)).toEqual([3, 3]);
    });

    it("uses the latest width on each update", () => {
        const controller = new EntryLinesController(Symbol(), 1);
        controller.update("abcdef");
        setWidth(2);
        controller.update("abcdef");
        expect(controller.lines.map(line => line.text)).toEqual(["ab", "cd", "ef"]);
    });

    it("assigns numbers and syncs to the original origin", () => {
        const controller = new EntryLinesController(Symbol(), 5);
        controller.update("abcd");
        const first = controller.lines[0];
        controller.setStartingNumber(9);
        expect(controller.lines.map(line => line.number)).toEqual([9, 10]);
        expect(controller.startsAt).toBe(5);
        expect(() => controller.setStartingNumber(0)).toThrow();
        expect(controller.lines.map(line => line.number)).toEqual([9, 10]);
        controller.sync();
        expect(controller.lines[0]).toBe(first);
        expect(controller.lines.map(line => line.number)).toEqual([5, 6]);
        controller.sync();
        expect(controller.lines.map(line => line.number)).toEqual([5, 6]);
    });
});

function setWidth(width: number) {
    Object.defineProperty(terminalIO, "width", { configurable: true, value: width });
}
