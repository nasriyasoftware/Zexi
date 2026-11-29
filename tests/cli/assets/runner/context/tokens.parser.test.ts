import TokensPointer from "@/core/cli/kernal/assets/runner/context/tokens.pointer";

describe("TokensPointer", () => {
    describe("Initialization", () => {
        it("starts before the first token", () => {
            const pointer = new TokensPointer(["a", "b"]);

            expect(pointer.index).toBe(-1);
            expect(pointer.peek()).toBe("a");
            expect(pointer.remaining()).toEqual(["a", "b"]);
            expect(pointer.hasNext()).toBe(true);
        });

        it("handles an empty token sequence", () => {
            const pointer = new TokensPointer([]);

            expect(pointer.index).toBe(-1);
            expect(pointer.hasNext()).toBe(false);
            expect(pointer.peek()).toBeUndefined();
            expect(pointer.next()).toBeUndefined();
            expect(pointer.remaining()).toEqual([]);
        });
    });

    describe("Advancement", () => {
        it("advances through tokens and updates its index", () => {
            const pointer = new TokensPointer([
                "first",
                "second",
                "third",
            ]);

            expect(pointer.next()).toBe("first");
            expect(pointer.index).toBe(0);
            expect(pointer.peek()).toBe("second");
            expect(pointer.remaining()).toEqual(["second", "third"]);
            expect(pointer.hasNext()).toBe(true);

            expect(pointer.next()).toBe("second");
            expect(pointer.index).toBe(1);
            expect(pointer.peek()).toBe("third");
            expect(pointer.remaining()).toEqual(["third"]);
            expect(pointer.hasNext()).toBe(true);

            expect(pointer.next()).toBe("third");
            expect(pointer.index).toBe(2);
            expect(pointer.peek()).toBeUndefined();
            expect(pointer.remaining()).toEqual([]);
            expect(pointer.hasNext()).toBe(false);
        });

        it("does not advance when no token is available", () => {
            const pointer = new TokensPointer(["only"]);

            expect(pointer.next()).toBe("only");
            expect(pointer.index).toBe(0);

            expect(pointer.next()).toBeUndefined();
            expect(pointer.index).toBe(0);

            expect(pointer.next()).toBeUndefined();
            expect(pointer.index).toBe(0);
        });
    });

    describe("Lookahead", () => {
        it("peeks at the next token without advancing", () => {
            const pointer = new TokensPointer(["first", "second"]);

            expect(pointer.peek()).toBe("first");
            expect(pointer.peek()).toBe("first");
            expect(pointer.index).toBe(-1);

            expect(pointer.next()).toBe("first");
            expect(pointer.peek()).toBe("second");
            expect(pointer.index).toBe(0);
        });

        it("returns undefined when peeking beyond the last token", () => {
            const pointer = new TokensPointer(["only"]);

            pointer.next();

            expect(pointer.peek()).toBeUndefined();
            expect(pointer.index).toBe(0);
            expect(pointer.hasNext()).toBe(false);
        });

        it("does not change its position when checking for remaining tokens", () => {
            const pointer = new TokensPointer(["first", "second"]);

            expect(pointer.remaining()).toEqual(["first", "second"]);
            expect(pointer.remaining()).toEqual(["first", "second"]);
            expect(pointer.index).toBe(-1);

            pointer.next();

            expect(pointer.remaining()).toEqual(["second"]);
            expect(pointer.index).toBe(0);
        });
    });

    describe("Remaining Tokens", () => {
        it("returns only tokens after the current position", () => {
            const pointer = new TokensPointer([
                "first",
                "second",
                "third",
            ]);

            pointer.next();

            expect(pointer.remaining()).toEqual([
                "second",
                "third",
            ]);

            pointer.next();

            expect(pointer.remaining()).toEqual(["third"]);
        });

        it("returns an independent copy of the remaining tokens", () => {
            const pointer = new TokensPointer(["first", "second"]);

            const remaining = pointer.remaining();
            remaining.push("third");
            remaining.shift();

            expect(remaining).toEqual(["second", "third"]);
            expect(pointer.remaining()).toEqual(["first", "second"]);
            expect(pointer.index).toBe(-1);
        });

        it("returns an empty array after all tokens have been consumed", () => {
            const pointer = new TokensPointer(["first", "second"]);

            pointer.next();
            pointer.next();

            expect(pointer.remaining()).toEqual([]);
            expect(pointer.hasNext()).toBe(false);
        });
    });

    describe("Token Array Ownership", () => {
        it("retains the original token array by reference", () => {
            const tokens = ["first", "second"];
            const pointer = new TokensPointer(tokens);

            tokens.push("third");

            expect(pointer.remaining()).toEqual([
                "first",
                "second",
                "third",
            ]);
        });

        it("reflects changes to the source array after construction", () => {
            const tokens = ["first", "second"];
            const pointer = new TokensPointer(tokens);

            pointer.next();
            tokens.push("third");

            expect(pointer.index).toBe(0);
            expect(pointer.peek()).toBe("second");
            expect(pointer.remaining()).toEqual([
                "second",
                "third",
            ]);
        });
    });
});