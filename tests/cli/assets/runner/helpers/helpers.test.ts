import { constructOptions } from "@/core/cli/kernal/assets/runner/helpers";

describe("constructOptions", () => {
    describe("Normalization", () => {
        it("normalizes option names and maps values", () => {
            const result = constructOptions([
                { name: "My-Option", value: "value-1", raw: "--My-Option" },
                { name: "v", value: true, raw: "-v" },
                { name: "debug", raw: "--debug" },
            ]);

            expect((result as any)).toEqual({
                "my-option": {
                    id: "my-option",
                    value: "value-1",
                    raw: "--My-Option",
                    negated: false,
                },
                v: {
                    id: "v",
                    value: true,
                    raw: "-v",
                    negated: false,
                },
                debug: {
                    id: "debug",
                    value: undefined,
                    raw: "--debug",
                    negated: false,
                },
            });
        });

        it("normalizes option names independently of their raw token text", () => {
            const result = constructOptions([
                { name: "VERBOSE", value: true, raw: "-V" },
            ]);

            expect(result).toHaveProperty("verbose");
            expect((result as any).verbose.id).toBe("verbose");
            expect((result as any).verbose.raw).toBe("-V");
        });

        it("preserves distinct entries for canonical names and abbreviations", () => {
            const result = constructOptions([
                { name: "output", value: "file.txt", raw: "--output" },
                { name: "o", value: "other.txt", raw: "-o" },
            ]);

            expect((result as any)).toEqual({
                output: {
                    id: "output",
                    value: "file.txt",
                    raw: "--output",
                    negated: false,
                },
                o: {
                    id: "o",
                    value: "other.txt",
                    raw: "-o",
                    negated: false,
                },
            });
        });
    });

    describe("Value and Provenance Retention", () => {
        it("preserves string values", () => {
            const result = constructOptions([
                { name: "output", value: "dist", raw: "--output=dist" },
            ]);

            expect((result as any).output.value).toBe("dist");
        });

        it("preserves boolean values", () => {
            const result = constructOptions([
                { name: "verbose", value: true, raw: "--verbose" },
            ]);

            expect((result as any).verbose.value).toBe(true);
        });

        it("preserves numeric-looking string values without conversion", () => {
            const result = constructOptions([
                { name: "width", value: "1920", raw: "--width=1920" },
            ]);

            expect((result as any).width.value).toBe("1920");
        });

        it("preserves undefined values", () => {
            const result = constructOptions([
                { name: "debug", raw: "--debug" },
            ]);

            expect((result as any).debug.value).toBeUndefined();
        });

        it("preserves the originating raw token", () => {
            const raw = "--output=dist/build.js";
            const result = constructOptions([
                { name: "output", value: "dist/build.js", raw },
            ]);

            expect((result as any).output.raw).toBe(raw);
        });
    });

    describe("Negation", () => {
        it("defaults negated to false when omitted", () => {
            const result = constructOptions([
                { name: "verbose", value: true, raw: "--verbose" },
            ]);

            expect((result as any).verbose.negated).toBe(false);
        });

        it("preserves an explicit true negation flag", () => {
            const result = constructOptions([
                { name: "cache", value: undefined, raw: "--no-cache", negated: true },
            ]);

            expect((result as any).cache.negated).toBe(true);
        });

        it("preserves an explicit false negation flag", () => {
            const result = constructOptions([
                { name: "cache", value: true, raw: "--cache", negated: false },
            ]);

            expect((result as any).cache.negated).toBe(false);
        });
    });

    describe("Collection", () => {
        it("returns an empty record when no option tokens are supplied", () => {
            expect(constructOptions([])).toEqual({});
        });

        it("constructs an independent entry for every option token", () => {
            const result = constructOptions([
                { name: "output", value: "dist", raw: "--output=dist" },
                { name: "verbose", value: true, raw: "--verbose" },
                { name: "width", value: '1920', raw: "--width=1920" },
            ]);

            expect(Object.keys(result)).toEqual([
                "output",
                "verbose",
                "width",
            ]);

            expect((result as any).output.id).toBe("output");
            expect((result as any).verbose.id).toBe("verbose");
            expect((result as any).width.id).toBe("width");
        });
    });

    describe("Error Handling", () => {
        it("throws with appended raw input when option name is invalid", () => {
            expect(() =>
                constructOptions([
                    { name: "1bad", value: "x", raw: "--1bad=x" },
                ]),
            ).toThrow("Must start with a letter | Input: --1bad=x");
        });

        it("preserves the original error when normalization fails", () => {
            let thrown: unknown;

            try {
                constructOptions([
                    { name: "1bad", value: "x", raw: "--1bad=x" },
                ]);
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(Error);
            expect((thrown as Error).message).toContain("Must start with a letter");
            expect((thrown as Error).message).toContain("Input: --1bad=x");
        });

        it("does not modify previously constructed entries when a later token is invalid", () => {
            const options = [
                { name: "output", value: "dist", raw: "--output=dist" },
                { name: "1bad", value: "x", raw: "--1bad=x" },
            ];

            expect(() => constructOptions(options)).toThrow(
                "Must start with a letter | Input: --1bad=x",
            );
        });
    });
});