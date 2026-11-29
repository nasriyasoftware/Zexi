import CLICommand from "@/core/cli/kernal/assets/commands/core/assets/cli.command";
import CLIOption from "@/core/cli/kernal/assets/option/option";
import TokensPointer from "@/core/cli/kernal/assets/runner/context/tokens.pointer";
import CLIRuntimeError from "@/core/cli/kernal/utils/runtime.error";
import { TokensParser } from "@/core/cli/kernal/assets/runner/helpers";

function createCommand(
    options: { name: string; abbrev?: string; dataType: "boolean" | "string" }[] = [],
    mode: "static" | "dynamic" = "static",
) {
    const command = new CLICommand("test", mode);

    for (const option of options) {
        command.options.add(new CLIOption(option));
    }

    return command;
}

describe("TokensParser", () => {
    describe("Command-Aware Parsing", () => {
        it("parses options for the current command and leaves its next word pending", () => {
            const command = createCommand([
                { name: "verbose", dataType: "boolean" },
            ]);
            const pointer = new TokensPointer(["--verbose", "build"]);
            const parser = new TokensParser(pointer);

            const result = parser.parseFor(command);

            expect(result.options).toEqual([
                { name: "verbose", value: true, raw: "--verbose" },
            ]);
            expect(parser.nextWord).toBe("build");
            expect(pointer.index).toBe(1);
            expect(pointer.remaining()).toEqual([]);
        });

        it("clears a pending command word when parsing the matched command", () => {
            const root = createCommand();
            const build = createCommand([
                { name: "verbose", dataType: "boolean" },
            ]);
            const pointer = new TokensPointer(["build", "--verbose"]);
            const parser = new TokensParser(pointer);

            const rootResult = parser.parseFor(root);

            expect(rootResult.options).toEqual([]);
            expect(parser.nextWord).toBe("build");

            const buildResult = parser.parseFor(build);

            expect(buildResult.options).toEqual([
                { name: "verbose", value: true, raw: "--verbose" },
            ]);
            expect(parser.nextWord).toBeUndefined();
            expect(pointer.index).toBe(1);
        });

        it("uses the matched command's option definitions", () => {
            const root = createCommand();
            const build = createCommand([
                { name: "output", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["build", "--output", "dist"]),
            );

            const rootResult = parser.parseFor(root);

            expect(rootResult.options).toEqual([]);
            expect(parser.nextWord).toBe("build");

            const buildResult = parser.parseFor(build);

            expect(buildResult.options).toEqual([
                { name: "output", value: "dist", raw: "--output" },
            ]);
            expect(parser.nextWord).toBeUndefined();
        });

        it("does not use another command's option definitions", () => {
            const root = createCommand();
            const parser = new TokensParser(
                new TokensPointer(["--output", "dist"]),
            );

            const result = parser.parseFor(root);

            expect(result.options).toEqual([
                { name: "output", raw: "--output" },
            ]);
            expect(parser.nextWord).toBe("dist");
        });

        it("returns a fresh result for each parse call", () => {
            const command = createCommand([
                { name: "verbose", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--verbose", "build", "--verbose"]),
            );

            const first = parser.parseFor(command);
            const second = parser.parseFor(command);

            expect(first).not.toBe(second);
            expect(first.options).not.toBe(second.options);
            expect(first.args).not.toBe(second.args);
            expect(first.args.dynamic).not.toBe(second.args.dynamic);
            expect(first.args.afterBreak).not.toBe(second.args.afterBreak);

            expect(first.options).toEqual([
                { name: "verbose", value: true, raw: "--verbose" },
            ]);
            expect(second.options).toEqual([
                { name: "verbose", value: true, raw: "--verbose" },
            ]);
        });
    });

    describe("Long Options", () => {
        it("parses a declared boolean option", () => {
            const command = createCommand([
                { name: "verbose", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--verbose"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "verbose", value: true, raw: "--verbose" },
            ]);
        });

        it("parses an inline value and preserves additional equals signs", () => {
            const command = createCommand([
                { name: "path", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--path=D:/server configs/?mode=fast"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                {
                    name: "path",
                    value: "D:/server configs/?mode=fast",
                    raw: "--path=D:/server configs/?mode=fast",
                },
            ]);
        });

        it("preserves an empty inline value", () => {
            const command = createCommand([
                { name: "path", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--path="]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "path", value: "", raw: "--path=" },
            ]);
        });

        it("consumes a separate value for a declared non-boolean option", () => {
            const command = createCommand([
                { name: "output", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--output", "dist"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "output", value: "dist", raw: "--output" },
            ]);
        });

        it("preserves a negative number as a separate option value", () => {
            const command = createCommand([
                { name: "count", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--count", "-5"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "count", value: "-5", raw: "--count" },
            ]);
        });

        it("does not consume a following long option as a value", () => {
            const command = createCommand([
                { name: "output", dataType: "string" },
                { name: "verbose", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--output", "--verbose"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "output", raw: "--output" },
                { name: "verbose", value: true, raw: "--verbose" },
            ]);
        });

        it("does not consume a following short option as a value", () => {
            const command = createCommand([
                { name: "output", dataType: "string" },
                { name: "verbose", abbrev: "v", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--output", "-v"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "output", raw: "--output" },
                { name: "v", value: true, raw: "-v" },
            ]);
        });

        it("preserves an unknown option without consuming its following token", () => {
            const command = createCommand();
            const parser = new TokensParser(
                new TokensPointer(["--unknown", "build"]),
            );

            const result = parser.parseFor(command);

            expect(result.options).toEqual([
                { name: "unknown", raw: "--unknown" },
            ]);
            expect(parser.nextWord).toBe("build");
        });

        it("uses the declared canonical name for a recognized long option", () => {
            const command = createCommand([
                { name: "output-file", abbrev: "o", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--output-file=dist"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                {
                    name: "output-file",
                    value: "dist",
                    raw: "--output-file=dist",
                },
            ]);
        });
    });

    describe("Negated Long Options", () => {
        it("parses a declared boolean negation", () => {
            const command = createCommand([
                { name: "emit", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--no-emit"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                {
                    name: "emit",
                    value: false,
                    raw: "--no-emit",
                    negated: true,
                },
            ]);
        });

        it("throws CLIRuntimeError when negating a declared non-boolean option", () => {
            const command = createCommand([
                { name: "output", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--no-output"]),
            );

            expect(() => parser.parseFor(command)).toThrow(CLIRuntimeError);
            expect(() => new TokensParser(
                new TokensPointer(["--no-output"]),
            ).parseFor(command)).toThrow(
                'Option "output" can only be used with a boolean option',
            );
        });

        it("throws CLIRuntimeError when a negated option has an inline value", () => {
            const command = createCommand([
                { name: "emit", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--no-emit=true"]),
            );

            expect(() => parser.parseFor(command)).toThrow(CLIRuntimeError);
            expect(() => new TokensParser(
                new TokensPointer(["--no-emit=true"]),
            ).parseFor(command)).toThrow(
                'Negated option "--no-emit" cannot have a value',
            );
        });

        it("treats an undeclared negation as an unknown option", () => {
            const command = createCommand();
            const parser = new TokensParser(
                new TokensPointer(["--no-emit", "build"]),
            );

            const result = parser.parseFor(command);

            expect(result.options).toEqual([
                { name: "no-emit", raw: "--no-emit" },
            ]);
            expect(parser.nextWord).toBe("build");
        });

        it("rejects negating a declared non-boolean option", () => {
            const command = createCommand([
                { name: "output", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--no-output"]),
            );

            expect(() => parser.parseFor(command)).toThrow(
                'Option "output" can only be used with a boolean option',
            );
        });
    });

    describe("Short Options", () => {
        it("parses a declared short boolean option", () => {
            const command = createCommand([
                { name: "verbose", abbrev: "v", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["-v"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "v", value: true, raw: "-v" },
            ]);
        });

        it("expands a group of boolean options", () => {
            const command = createCommand([
                { name: "all", abbrev: "a", dataType: "boolean" },
                { name: "verbose", abbrev: "v", dataType: "boolean" },
                { name: "quiet", abbrev: "q", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["-avq"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "a", value: true, raw: "-avq" },
                { name: "v", value: true, raw: "-avq" },
                { name: "q", value: true, raw: "-avq" },
            ]);
        });

        it("uses the first non-boolean option to consume the group remainder", () => {
            const command = createCommand([
                { name: "verbose", abbrev: "v", dataType: "boolean" },
                { name: "output", abbrev: "o", dataType: "string" },
                { name: "quiet", abbrev: "q", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["-voq"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "v", value: true, raw: "-voq" },
                { name: "o", value: "q", raw: "-voq" },
            ]);
        });

        it("consumes a separate value for a short non-boolean option", () => {
            const command = createCommand([
                { name: "output", abbrev: "o", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["-o", "dist"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "o", value: "dist", raw: "-o" },
            ]);
        });

        it("parses an attached short-option value", () => {
            const command = createCommand([
                { name: "output", abbrev: "o", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["-odist"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "o", value: "dist", raw: "-odist" },
            ]);
        });

        it("parses an inline short-option value and preserves additional equals signs", () => {
            const command = createCommand([
                { name: "output", abbrev: "o", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["-o=value=with=equals"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                {
                    name: "o",
                    value: "value=with=equals",
                    raw: "-o=value=with=equals",
                },
            ]);
        });

        it("preserves an empty inline short-option value", () => {
            const command = createCommand([
                { name: "output", abbrev: "o", dataType: "string" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["-o="]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "o", value: "", raw: "-o=" },
            ]);
        });

        it("does not consume a following option as a short-option value", () => {
            const command = createCommand([
                { name: "output", abbrev: "o", dataType: "string" },
                { name: "verbose", abbrev: "v", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["-o", "-v"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "o", raw: "-o" },
                { name: "v", value: true, raw: "-v" },
            ]);
        });

        it("preserves an unknown short option as a flag", () => {
            const command = createCommand();
            const parser = new TokensParser(
                new TokensPointer(["-x"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "x", value: true, raw: "-x" },
            ]);
        });

        it("preserves the supplied abbreviation instead of the canonical name", () => {
            const command = createCommand([
                { name: "verbose", abbrev: "v", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["-v"]),
            );

            expect(parser.parseFor(command).options).toEqual([
                { name: "v", value: true, raw: "-v" },
            ]);
        });
    });

    describe("Ordinary Tokens", () => {
        it("pauses on the first ordinary token in static mode", () => {
            const command = createCommand();
            const pointer = new TokensPointer(["build", "another"]);
            const parser = new TokensParser(pointer);

            const result = parser.parseFor(command);

            expect(result.args.dynamic).toEqual([]);
            expect(result.args.afterBreak).toEqual([]);
            expect(parser.nextWord).toBe("build");
            expect(pointer.index).toBe(0);
        });

        it("collects ordinary tokens in dynamic mode", () => {
            const command = createCommand([], "dynamic");
            const parser = new TokensParser(
                new TokensPointer(["react", "typescript", "vite"]),
            );

            const result = parser.parseFor(command);

            expect(result.args.dynamic).toEqual([
                "react",
                "typescript",
                "vite",
            ]);
            expect(parser.nextWord).toBeUndefined();
        });

        it("continues parsing options after dynamic arguments", () => {
            const command = createCommand([
                { name: "save", abbrev: "s", dataType: "boolean" },
            ], "dynamic");
            const parser = new TokensParser(
                new TokensPointer(["install", "react", "-s"]),
            );

            const result = parser.parseFor(command);

            expect(result.args.dynamic).toEqual(["install", "react"]);
            expect(result.options).toEqual([
                { name: "s", value: true, raw: "-s" },
            ]);
        });
    });

    describe("Breakpoint", () => {
        it("collects all tokens after the option break as positional arguments", () => {
            const command = createCommand();
            const pointer = new TokensPointer(["--", "-v", "input.txt"]);
            const parser = new TokensParser(pointer);

            const result = parser.parseFor(command);

            expect(result.options).toEqual([]);
            expect(result.args.dynamic).toEqual([]);
            expect(result.args.afterBreak).toEqual(["-v", "input.txt"]);
            expect(parser.nextWord).toBeUndefined();
            expect(pointer.hasNext()).toBe(false);
        });

        it("preserves options parsed before the breakpoint", () => {
            const command = createCommand([
                { name: "verbose", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--verbose", "--", "--verbose"]),
            );

            const result = parser.parseFor(command);

            expect(result.options).toEqual([
                { name: "verbose", value: true, raw: "--verbose" },
            ]);
            expect(result.args.afterBreak).toEqual(["--verbose"]);
        });

        it("drains all remaining tokens without interpreting them", () => {
            const command = createCommand();
            const pointer = new TokensPointer([
                "--",
                "first",
                "--second",
                "-x",
                "last",
            ]);
            const parser = new TokensParser(pointer);

            const result = parser.parseFor(command);

            expect(result.args.afterBreak).toEqual([
                "first",
                "--second",
                "-x",
                "last",
            ]);
            expect(pointer.hasNext()).toBe(false);
        });

        it("throws a plain Error when parsing again after the breakpoint", () => {
            const command = createCommand();
            const parser = new TokensParser(
                new TokensPointer(["--", "input.txt"]),
            );

            parser.parseFor(command);

            let thrown: unknown;

            try {
                parser.parseFor(command);
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(Error);
            expect(thrown).not.toBeInstanceOf(CLIRuntimeError);
            expect((thrown as Error).message).toBe(
                "Invariant violation: attempting to parse CLI for a command after a breakpoint",
            );
        });

        it("prevents parsing another command after the breakpoint", () => {
            const root = createCommand();
            const build = createCommand([
                { name: "verbose", dataType: "boolean" },
            ]);
            const parser = new TokensParser(
                new TokensPointer(["--", "input.txt"]),
            );

            parser.parseFor(root);

            expect(() => parser.parseFor(build)).toThrow(
                "Invariant violation: attempting to parse CLI for a command after a breakpoint",
            );
        });
    });
});