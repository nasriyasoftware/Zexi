import ScreenEntry from "@/core/terminal/screen/tom/entries/entry";
import terminalIO from "@/core/terminal/io";

const descriptor = Object.getOwnPropertyDescriptor(terminalIO, "width");

describe("ScreenEntry", () => {
    beforeEach(() => setWidth(3));
    afterEach(() => {
        if (descriptor) Object.defineProperty(terminalIO, "width", descriptor);
        else Reflect.deleteProperty(terminalIO, "width");
    });

    it("parses initial content with stable identity and global numbers", () => {
        const entry = new ScreenEntry({ content: "abcd", startsAt: 5, isError: true });
        expect(typeof entry.id).toBe("symbol");
        expect(entry.isError).toBe(true);
        expect(entry.startsAt).toBe(5);
        expect(entry.height).toBe(2);
        expect(entry.lastHeight).toBe(0);
        expect(entry.lines.map(line => [line.text, line.number])).toEqual([["abc", 5], ["d", 6]]);
        expect(entry.lines.every(line => line.entryId === entry.id)).toBe(true);
    });

    it("tracks height changes and retains the latest unwrapped content", () => {
        const entry = new ScreenEntry({ content: "abc", startsAt: 2, isError: false });
        const id = entry.id;
        expect(entry.updateContent("abcdefg")).toBe(true);
        expect(entry.height).toBe(3);
        expect(entry.lastHeight).toBe(1);
        expect(entry.updateContent("abcdef")).toBe(true);
        expect(entry.lastHeight).toBe(3);
        expect(entry.updateContent("uvwxyz")).toBe(false);
        expect(entry.lastHeight).toBe(3);
        setWidth(6);
        expect(entry.refresh()).toBe(true);
        expect(entry.height).toBe(1);
        expect(entry.lastHeight).toBe(2);
        expect(entry.lines[0].text).toBe("uvwxyz");
        expect(entry.lines[0].number).toBe(2);
        expect(entry.id).toBe(id);
    });

    it("moves and renumbers existing lines without replacing them", () => {
        const entry = new ScreenEntry({ content: "abcd", startsAt: 5, isError: false });
        const first = entry.lines[0];
        entry.moveUp();
        expect(entry.startsAt).toBe(4);
        entry.moveDown(3);
        expect(entry.lines.map(line => line.number)).toEqual([7, 8]);
        expect(entry.lines[0]).toBe(first);
        entry.setStartsAt(1);
        expect(entry.lines.map(line => line.number)).toEqual([1, 2]);
        expect(() => entry.moveUp()).toThrow(RangeError);
        for (const value of [0, -1, 1.5, NaN]) {
            expect(() => entry.setStartsAt(value)).toThrow(RangeError);
        }
        expect(entry.startsAt).toBe(1);
        expect(entry.lines.map(line => line.number)).toEqual([1, 2]);
    });

    it("represents empty content as one line", () => {
        const entry = new ScreenEntry({ content: "", startsAt: 1, isError: false });
        expect(entry.height).toBe(1);
        expect(entry.lines[0].text).toBe("");
        expect(entry.isError).toBe(false);
    });
});

function setWidth(width: number) {
    Object.defineProperty(terminalIO, "width", { configurable: true, value: width });
}