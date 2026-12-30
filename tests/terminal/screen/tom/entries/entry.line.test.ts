import EntryLine from "@/core/terminal/screen/tom/entries/entry.line";

describe("EntryLine", () => {
    it("retains identity, text and logical number", () => {
        const id = Symbol();
        const line = new EntryLine(id, { text: "hello", number: 4 });
        expect(line.entryId).toBe(id);
        expect(line.text).toBe("hello");
        expect(line.number).toBe(4);
        expect(line.width).toBe(5);
    });

    it("measures visible terminal columns", () => {
        expect(new EntryLine(Symbol(), { text: "", number: 1 }).width).toBe(0);
        expect(new EntryLine(Symbol(), { text: "aé中", number: 1 }).width).toBe(4);
        expect(new EntryLine(Symbol(), { text: "😀", number: 1 }).width).toBe(2);
        expect(new EntryLine(Symbol(), { text: "e\u0301", number: 1 }).width).toBe(1);
        expect(new EntryLine(Symbol(), { text: "\x1b[31m中😀\x1b[0m", number: 1 }).width).toBe(4);
        expect(new EntryLine(Symbol(), { text: "\x1b[31mabc\x1b[0m", number: 1 }).width).toBe(3);
    });

    it("renumbers without changing content or identity", () => {
        const id = Symbol();
        const line = new EntryLine(id, { text: "abc", number: 2 });
        line.changeNumber(8);
        expect(line.number).toBe(8);
        expect(line.entryId).toBe(id);
        expect(line.text).toBe("abc");
        expect(line.width).toBe(3);
        expect(() => line.changeNumber(0)).toThrow();
        expect(() => line.changeNumber(-1)).toThrow();
        expect(line.number).toBe(8);
    });
});
