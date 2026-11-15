import CLICommand from "@/core/cli/kernal/assets/command/core/cli.command";
import CLIOption from "@/core/cli/kernal/assets/option/option";
import TokensPointer from "@/core/cli/kernal/assets/runner/context/tokens.pointer";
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
    it("parses options for the current command and leaves its next word pending", () => {
        const app = createCommand([{
            name: "verbose",
            dataType: "boolean",
        }]);
        const pointer = new TokensPointer(["--verbose", "build"]);
        const parser = new TokensParser(pointer);

        const result = parser.parseFor(app);

        expect(result.options).toEqual([
            { name: "verbose", value: true, raw: "--verbose" },
        ]);
        expect(parser.nextWord).toBe("build");
        expect(pointer.index).toBe(1);
        expect(pointer.remaining()).toEqual([]);
    });

    it("clears a pending command word when parsing the matched command", () => {
        const app = createCommand();
        const pointer = new TokensPointer(["build", "--verbose"]);
        const parser = new TokensParser(pointer);
        const build = createCommand([{
            name: "verbose",
            dataType: "boolean",
        }]);

        parser.parseFor(app);

        expect(parser.nextWord).toBe("build");
        const result = parser.parseFor(build);

        expect(parser.nextWord).toBeUndefined();
        expect(pointer.index).toBe(1);
        expect(result.options).toEqual([
            { name: "verbose", value: true, raw: "--verbose" },
        ]);
    });

    it("consumes a value for a declared value-taking option before pausing", () => {
        const app = createCommand([{
            name: "output",
            dataType: "string",
        }]);
        const parser = new TokensParser(new TokensPointer(["--output", "dist", "build"]));

        const result = parser.parseFor(app);

        expect(result.options).toEqual([
            { name: "output", value: "dist", raw: "--output" },
        ]);
        expect(parser.nextWord).toBe("build");
    });

    it("preserves spaces and additional equals signs in inline long-option values", () => {
        const app = createCommand([{
            name: "path",
            dataType: "string",
        }]);
        const parser = new TokensParser(
            new TokensPointer(["--path=D:/server configs/?mode=fast"]),
        );

        const result = parser.parseFor(app);

        expect(result.options).toEqual([
            {
                name: "path",
                value: "D:/server configs/?mode=fast",
                raw: "--path=D:/server configs/?mode=fast",
            },
        ]);
    });

    it("preserves an empty inline long-option value", () => {
        const app = createCommand([{
            name: "path",
            dataType: "string",
        }]);
        const parser = new TokensParser(new TokensPointer(["--path="]));

        expect(parser.parseFor(app).options).toEqual([
            { name: "path", value: "", raw: "--path=" },
        ]);
    });

    it("preserves additional equals signs in inline short-option values", () => {
        const app = createCommand([
            { name: "verbose", abbrev: "v", dataType: "boolean" },
            { name: "output", abbrev: "o", dataType: "string" },
        ]);
        const parser = new TokensParser(
            new TokensPointer(["-vo=value=with=equals"]),
        );

        expect(parser.parseFor(app).options).toEqual([
            { name: "v", value: true, raw: "-vo=value=with=equals" },
            { name: "o", value: "value=with=equals", raw: "-vo=value=with=equals" },
        ]);
    });

    it("rejects an explicit value on a declared boolean negation", () => {
        const app = createCommand([{
            name: "emit",
            dataType: "boolean",
        }]);
        const parser = new TokensParser(
            new TokensPointer(["--no-emit=true"]),
        );

        expect(() => parser.parseFor(app)).toThrow(
            'Negated option "--no-emit" cannot have a value',
        );
    });

    it("leaves a following option unconsumed when a value is missing", () => {
        const app = createCommand([
            { name: "output", dataType: "string" },
            { name: "verbose", dataType: "boolean" },
        ]);
        const parser = new TokensParser(
            new TokensPointer(["--output", "--no-verbose", "build"]),
        );

        const result = parser.parseFor(app);

        expect(result.options).toEqual([
            { name: "output", raw: "--output" },
            { name: "verbose", value: false, raw: "--no-verbose", negated: true },
        ]);
        expect(parser.nextWord).toBe("build");
    });

    it("rejects negating a declared non-boolean option", () => {
        const app = createCommand([{
            name: "output",
            dataType: "string",
        }]);
        const parser = new TokensParser(new TokensPointer(["--no-output"]));

        expect(() => parser.parseFor(app)).toThrow(
            'Option "output" is not boolean and cannot be negated',
        );
    });

    it("collects dynamic words while continuing to parse options until the break", () => {
        const install = createCommand([
            { name: "save-dev", abbrev: "d", dataType: "boolean" },
            { name: "source", dataType: "string" },
        ], "dynamic");
        const parser = new TokensParser(
            new TokensPointer(["react", "-d", "--source=github", "--", "--literal"]),
        );

        const result = parser.parseFor(install);

        expect(result.options).toEqual([
            { name: "d", value: true, raw: "-d" },
            { name: "source", value: "github", raw: "--source=github" },
        ]);
        expect(result.args.dynamic).toEqual(["react"]);
        expect(result.args.afterBreak).toEqual(["--literal"]);
        expect(parser.nextWord).toBeUndefined();
    });

    it("uses the matched command's option definitions", () => {
        const app = createCommand();
        const parser = new TokensParser(
            new TokensPointer(["build", "--output", "dist"]),
        );
        const rootResult = parser.parseFor(app);
        const build = new CLICommand("build", "static");
        build.options.add(new CLIOption({
            name: "output",
            dataType: "string",
        }));

        expect(rootResult.options).toEqual([]);
        expect(parser.nextWord).toBe("build");

        const buildResult = parser.parseFor(build);

        expect(buildResult.options).toEqual([
            { name: "output", value: "dist", raw: "--output" },
        ]);
        expect(parser.nextWord).toBeUndefined();
    });

    it("uses option abbreviations and types when parsing short-option groups", () => {
        const app = createCommand([
            { name: "verbose", abbrev: "v", dataType: "boolean" },
            { name: "output", abbrev: "o", dataType: "string" },
        ]);
        const parser = new TokensParser(
            new TokensPointer(["-vo", "dist", "build"]),
        );

        const result = parser.parseFor(app);

        expect(result.options).toEqual([
            { name: "v", value: true, raw: "-vo" },
            { name: "o", value: "dist", raw: "-vo" },
        ]);
        expect(parser.nextWord).toBe("build");
    });

    it("does not consume the next word as the value of an unknown option", () => {
        const app = createCommand();
        const parser = new TokensParser(
            new TokensPointer(["--unknown", "build"]),
        );

        const result = parser.parseFor(app);

        expect(result.options).toEqual([
            { name: "unknown", raw: "--unknown" },
        ]);
        expect(parser.nextWord).toBe("build");
    });

    it("collects all tokens after the option break as positional arguments", () => {
        const app = createCommand();
        const parser = new TokensParser(
            new TokensPointer(["--", "-v", "input.txt"]),
        );

        const result = parser.parseFor(app);

        expect(result.args.afterBreak).toEqual(["-v", "input.txt"]);
        expect(result.args.dynamic).toEqual([]);
        expect(parser.nextWord).toBeUndefined();
    });
});
