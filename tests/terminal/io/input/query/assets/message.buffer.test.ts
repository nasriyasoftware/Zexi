import MessageBuffer from "@/core/terminal/io/input/query/assets/message.buffer";

describe("MessageBuffer", () => {
    let buffer: MessageBuffer;

    beforeEach(() => {
        buffer = new MessageBuffer();
    });

    describe("append", () => {
        it("should append a string", () => {
            buffer.append("Hello");

            expect(buffer.toString()).toBe("Hello");
        });

        it("should append a Buffer as UTF-8 text", () => {
            buffer.append(Buffer.from("Hello", "utf8"));

            expect(buffer.toString()).toBe("Hello");
        });

        it("should append multiple strings consecutively", () => {
            buffer.append("Hello");
            buffer.append(" ");
            buffer.append("World");

            expect(buffer.toString()).toBe("Hello World");
        });

        it("should append multiple Buffer chunks consecutively", () => {
            buffer.append(Buffer.from("Hello"));
            buffer.append(Buffer.from(" "));
            buffer.append(Buffer.from("World"));

            expect(buffer.toString()).toBe("Hello World");
        });

        it("should append strings and Buffer chunks together", () => {
            buffer.append("Hello");
            buffer.append(Buffer.from(" "));
            buffer.append("World");

            expect(buffer.toString()).toBe("Hello World");
        });

        it("should not insert delimiters between appended chunks", () => {
            buffer.append("Hello");
            buffer.append("World");

            expect(buffer.toString()).toBe("HelloWorld");
        });

        it("should append an empty string without changing the buffer", () => {
            buffer.append("Hello");
            buffer.append("");

            expect(buffer.toString()).toBe("Hello");
        });

        it("should append an empty Buffer without changing the buffer", () => {
            buffer.append("Hello");
            buffer.append(Buffer.alloc(0));

            expect(buffer.toString()).toBe("Hello");
        });

        it("should decode each Buffer independently as UTF-8", () => {
            buffer.append(Buffer.from([0xE2, 0x82]));
            buffer.append(Buffer.from([0xAC]));

            // Each chunk is decoded independently, so a split multibyte
            // character is not reconstructed across chunks.
            expect(buffer.toString()).toBe("\uFFFD\uFFFD");
        });

        it("should retain appended text without an automatic size limit", () => {
            const input = "A".repeat(10_000);

            buffer.append(input);

            expect(buffer.toString()).toBe(input);
            expect(buffer.toString()).toHaveLength(10_000);
        });
    });

    describe("splice", () => {
        beforeEach(() => {
            buffer.append("0123456789");
        });

        it("should retain text from the specified start index", () => {
            buffer.splice(5);

            expect(buffer.toString()).toBe("56789");
        });

        it("should retain text up to the specified end index", () => {
            buffer.splice(0, 5);

            expect(buffer.toString()).toBe("01234");
        });

        it("should retain text between the specified start and end indexes", () => {
            buffer.splice(2, 7);

            expect(buffer.toString()).toBe("23456");
        });

        it("should support negative start indexes", () => {
            buffer.splice(-4);

            expect(buffer.toString()).toBe("6789");
        });

        it("should support negative end indexes", () => {
            buffer.splice(0, -5);

            expect(buffer.toString()).toBe("01234");
        });

        it("should support negative start and end indexes", () => {
            buffer.splice(-7, -2);

            expect(buffer.toString()).toBe("34567");
        });

        it("should replace the buffer with an empty string when start exceeds its length", () => {
            buffer.splice(20);

            expect(buffer.toString()).toBe("");
        });

        it("should replace the buffer with an empty string when the range is reversed", () => {
            buffer.splice(7, 2);

            expect(buffer.toString()).toBe("");
        });

        it("should support a zero start index", () => {
            buffer.splice(0);

            expect(buffer.toString()).toBe("0123456789");
        });

        it("should support trimming the buffer to a fixed-length suffix", () => {
            buffer.splice(-4);

            expect(buffer.toString()).toBe("6789");
        });

        it("should operate on UTF-16 code units", () => {
            buffer.clear();
            buffer.append("A😀B");

            buffer.splice(0, 2);

            // The emoji occupies two UTF-16 code units.
            expect(buffer.toString()).toBe("A\uD83D");
        });
    });

    describe("match", () => {
        it("should return a match when the pattern is found", () => {
            buffer.append("\u001B[12;34R");

            const result = buffer.match(/\u001B\[(\d+);(\d+)R/);

            expect(result).not.toBeNull();
            expect(result?.[0]).toBe("\u001B[12;34R");
            expect(result?.[1]).toBe("12");
            expect(result?.[2]).toBe("34");
        });

        it("should return null when the pattern is not found", () => {
            buffer.append("Hello World");

            const result = buffer.match(/\u001B\[(\d+);(\d+)R/);

            expect(result).toBeNull();
        });

        it("should match literal text using a regular expression", () => {
            buffer.append("Hello World");

            expect(buffer.match(/World/)).toEqual(
                expect.arrayContaining(["World"])
            );
        });

        it("should support regular expressions with flags", () => {
            buffer.append("Hello World");

            expect(buffer.match(/world/i)?.[0]).toBe("World");
        });

        it("should return only the first match for a non-global expression", () => {
            buffer.append("A1 B2 C3");

            const result = buffer.match(/\d/);

            expect(result?.[0]).toBe("1");
        });

        it("should return all matches for a global expression", () => {
            buffer.append("A1 B2 C3");

            const result = buffer.match(/\d/g);

            expect(result).toEqual(["1", "2", "3"]);
        });

        it("should not consume matched text", () => {
            buffer.append("Response: 123");

            buffer.match(/\d+/);

            expect(buffer.toString()).toBe("Response: 123");
        });

        it("should support matching a response split across chunks", () => {
            buffer.append(Buffer.from("\u001B[12;"));
            buffer.append(Buffer.from("34R"));

            const result = buffer.match(/\u001B\[(\d+);(\d+)R/);

            expect(result?.[0]).toBe("\u001B[12;34R");
            expect(result?.[1]).toBe("12");
            expect(result?.[2]).toBe("34");
        });

        it("should return null for an incomplete response", () => {
            buffer.append("\u001B[12;");

            expect(buffer.match(/\u001B\[(\d+);(\d+)R/)).toBeNull();
        });

        it("should find a response after unrelated input", () => {
            buffer.append("unrelated input");
            buffer.append("\u001B[12;34R");

            const result = buffer.match(/\u001B\[(\d+);(\d+)R/);

            expect(result?.[0]).toBe("\u001B[12;34R");
        });
    });

    describe("clear", () => {
        it("should clear accumulated text", () => {
            buffer.append("Hello World");

            buffer.clear();

            expect(buffer.toString()).toBe("");
        });

        it("should allow appending new text after clearing", () => {
            buffer.append("Old content");

            buffer.clear();
            buffer.append("New content");

            expect(buffer.toString()).toBe("New content");
        });

        it("should be safe to call when the buffer is already empty", () => {
            buffer.clear();

            expect(buffer.toString()).toBe("");
        });

        it("should clear text regardless of its source", () => {
            buffer.append("Hello");
            buffer.append(Buffer.from(" World"));

            buffer.clear();

            expect(buffer.toString()).toBe("");
        });
    });

    describe("toString", () => {
        it("should return an empty string for a new buffer", () => {
            expect(buffer.toString()).toBe("");
        });

        it("should return the accumulated text", () => {
            buffer.append("Hello");
            buffer.append(Buffer.from(" "));
            buffer.append("World");

            expect(buffer.toString()).toBe("Hello World");
        });

        it("should not modify the buffer", () => {
            buffer.append("Hello World");

            const result = buffer.toString();

            expect(result).toBe("Hello World");
            expect(buffer.toString()).toBe("Hello World");
        });

        it("should reflect changes made by splice", () => {
            buffer.append("Hello World");

            buffer.splice(6);

            expect(buffer.toString()).toBe("World");
        });

        it("should reflect changes made by clear", () => {
            buffer.append("Hello World");

            buffer.clear();

            expect(buffer.toString()).toBe("");
        });
    });

    describe("combined operations", () => {
        it("should accumulate, match, and clear a complete terminal response", () => {
            buffer.append(Buffer.from("\u001B[12;"));
            buffer.append(Buffer.from("34R"));

            const response = buffer.match(/\u001B\[(\d+);(\d+)R/);

            expect(response?.[1]).toBe("12");
            expect(response?.[2]).toBe("34");

            buffer.clear();

            expect(buffer.toString()).toBe("");
        });

        it("should retain a suffix while waiting for an incomplete response", () => {
            buffer.append("unrelated input".repeat(10));
            buffer.append("\u001B[12;");

            expect(buffer.match(/\u001B\[(\d+);(\d+)R/)).toBeNull();

            buffer.splice(-5);

            expect(buffer.toString()).toBe("\u001B[12;");
        });

        it("should match a response after retaining an incomplete suffix", () => {
            buffer.append("unrelated input".repeat(10));
            buffer.append("\u001B[12;");

            buffer.splice(-5);
            buffer.append("34R");

            const response = buffer.match(/\u001B\[(\d+);(\d+)R/);

            expect(response?.[0]).toBe("\u001B[12;34R");
            expect(response?.[1]).toBe("12");
            expect(response?.[2]).toBe("34");
        });

        it("should support reusing the buffer for multiple responses", () => {
            buffer.append("\u001B[12;34R");

            const firstResponse = buffer.match(/\u001B\[(\d+);(\d+)R/);

            expect(firstResponse?.[1]).toBe("12");
            expect(firstResponse?.[2]).toBe("34");

            buffer.clear();
            buffer.append("\u001B[56;78R");

            const secondResponse = buffer.match(/\u001B\[(\d+);(\d+)R/);

            expect(secondResponse?.[1]).toBe("56");
            expect(secondResponse?.[2]).toBe("78");
        });
    });
});