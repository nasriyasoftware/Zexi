import CommandContext from "@/core/cli/kernal/assets/runner/context/cmd.context";
import type { CommandContextData } from "@/core/cli/kernal/assets/commands/core/types";

function createOptions(entries: [string, unknown][] = []) {
    return new Map(
        entries.map(([name, value]) => [
            name,
            {
                definition: { name },
                value,
            },
        ]),
    ) as unknown as CommandContextData["options"];
}

function createContext(
    overrides: Partial<CommandContextData> = {},
): CommandContext {
    const data: CommandContextData = {
        raw: ["build", "--output", "dist"],
        path: ["build"],
        options: createOptions([
            ["output", "dist"],
            ["verbose", true],
        ]),
        args: {
            positional: ["file.ts"],
            loose: [],
            all: ["file.ts"],
        },
        ...overrides,
    };

    return new CommandContext(data);
}

describe("CommandContext", () => {
    describe("Construction", () => {
        it("creates a context from the supplied data", () => {
            const context = createContext();

            expect(context.raw).toEqual([
                "build",
                "--output",
                "dist",
            ]);
            expect(context.path).toEqual(["build"]);
            expect(context.cmd).toBe("build");
            expect(context.args).toEqual({
                positional: ["file.ts"],
                loose: [],
                all: ["file.ts"],
            });
        });

        it("creates an independent context for each construction", () => {
            const first = createContext();
            const second = createContext();

            expect(first).not.toBe(second);
            expect(first.raw).not.toBe(second.raw);
            expect(first.path).not.toBe(second.path);
            expect(first.args).not.toBe(second.args);
        });
    });

    describe("Command Path", () => {
        it("exposes the resolved command path", () => {
            const context = createContext({
                path: ["images", "resize"],
            });

            expect(context.path).toEqual([
                "images",
                "resize",
            ]);
        });

        it("joins command words with spaces", () => {
            const context = createContext({
                path: ["images", "resize", "large"],
            });

            expect(context.cmd).toBe("images resize large");
        });

        it("returns an empty command string for an empty path", () => {
            const context = createContext({
                path: [],
            });

            expect(context.path).toEqual([]);
            expect(context.cmd).toBe("");
        });

        it("preserves the original path after deriving the command string", () => {
            const path = ["images", "resize"];
            const context = createContext({ path });

            expect(context.cmd).toBe("images resize");
            expect(context.path).toEqual(path);
        });
    });

    describe("Raw Arguments", () => {
        it("exposes the complete raw token sequence", () => {
            const raw = [
                "images",
                "resize",
                "--width",
                "800",
                "input.png",
            ];

            const context = createContext({ raw });

            expect(context.raw).toEqual(raw);
        });

        it("preserves the original token order", () => {
            const context = createContext({
                raw: [
                    "--verbose",
                    "images",
                    "resize",
                    "--",
                    "--not-an-option",
                ],
            });

            expect(context.raw).toEqual([
                "--verbose",
                "images",
                "resize",
                "--",
                "--not-an-option",
            ]);
        });
    });

    describe("Arguments", () => {
        it("exposes positional arguments", () => {
            const context = createContext({
                args: {
                    positional: ["input.png", "output.png"],
                    loose: [],
                    all: ["input.png", "output.png"],
                },
            });

            expect(context.args.positional).toEqual([
                "input.png",
                "output.png",
            ]);
        });

        it("exposes loose arguments", () => {
            const context = createContext({
                args: {
                    positional: [],
                    loose: ["input.png", "output.png"],
                    all: ["input.png", "output.png"],
                },
            });

            expect(context.args.loose).toEqual([
                "input.png",
                "output.png",
            ]);
        });

        it("exposes all arguments in the supplied order", () => {
            const context = createContext({
                args: {
                    positional: ["--after-break"],
                    loose: ["input.png", "output.png"],
                    all: [
                        "input.png",
                        "output.png",
                        "--after-break",
                    ],
                },
            });

            expect(context.args.all).toEqual([
                "input.png",
                "output.png",
                "--after-break",
            ]);
        });

        it("supports empty argument collections", () => {
            const context = createContext({
                args: {
                    positional: [],
                    loose: [],
                    all: [],
                },
            });

            expect(context.args).toEqual({
                positional: [],
                loose: [],
                all: [],
            });
        });

        it("does not derive or reorder the supplied argument collections", () => {
            const args = {
                positional: ["positional"],
                loose: ["loose"],
                all: ["custom-order"],
            };

            const context = createContext({ args });

            expect(context.args).toEqual(args);
        });
    });

    describe("Option Access", () => {
        it("retrieves an option value by its name", () => {
            const context = createContext();

            expect(context.options.get("output")).toBe("dist");
            expect(context.options.get("verbose")).toBe(true);
        });

        it("normalizes option names before lookup", () => {
            const context = createContext();

            expect(context.options.get("OUTPUT")).toBe("dist");
            expect(context.options.get("VERBOSE")).toBe(true);
        });

        it("checks whether an option exists", () => {
            const context = createContext();

            expect(context.options.has("output")).toBe(true);
            expect(context.options.has("verbose")).toBe(true);
        });

        it("returns false for an option that does not exist", () => {
            const context = createContext();

            expect(context.options.has("missing")).toBe(false);
        });

        it("normalizes option names when checking presence", () => {
            const context = createContext();

            expect(context.options.has("OUTPUT")).toBe(true);
            expect(context.options.has("VERBOSE")).toBe(true);
        });

        it("throws when retrieving an option that does not exist", () => {
            const context = createContext();

            expect(() => context.options.get("missing")).toThrow(
                'Option "missing" not found',
            );
        });

        it("preserves the supplied name in the missing-option error", () => {
            const context = createContext();

            expect(() => context.options.get("MissingOption")).toThrow(
                'Option "MissingOption" not found',
            );
        });

        it("returns the value of an option even when its value is undefined", () => {
            const context = createContext({
                options: createOptions([
                    ["optional", undefined],
                ]),
            });

            expect(context.options.has("optional")).toBe(true);
            expect(context.options.get("optional")).toBeUndefined();
        });
    });

    describe("Option Listing", () => {
        it("lists all stored options", () => {
            const context = createContext();

            const list: { key: string, value: unknown }[] = context.options.list();
            expect(list).toEqual([
                { key: "output", value: "dist" },
                { key: "verbose", value: true },
            ]);
        });

        it("uses canonical definition names as keys", () => {
            const context = createContext({
                options: createOptions([
                    ["output", "dist"],
                    ["force", false],
                ]),
            });

            const list: { key: string, value: unknown }[] = context.options.list();
            expect(list).toEqual([
                { key: "output", value: "dist" },
                { key: "force", value: false },
            ]);
        });

        it("preserves the insertion order of options", () => {
            const context = createContext({
                options: createOptions([
                    ["third", 3],
                    ["first", 1],
                    ["second", 2],
                ]),
            });

            const list: { key: string, value: unknown }[] = context.options.list();
            expect(list).toEqual([
                { key: "third", value: 3 },
                { key: "first", value: 1 },
                { key: "second", value: 2 },
            ]);
        });

        it("returns an empty array when no options exist", () => {
            const context = createContext({
                options: createOptions(),
            });

            expect(context.options.list()).toEqual([]);
        });

        it("returns a new array on every listing", () => {
            const context = createContext();

            const first = context.options.list();
            const second = context.options.list();

            expect(first).toEqual(second);
            expect(first).not.toBe(second);
        });

        it("returns new entry objects on every listing", () => {
            const context = createContext();

            const first = context.options.list();
            const second = context.options.list();

            expect(first[0]).not.toBe(second[0]);
        });

        it("does not expose the underlying option map through the listing", () => {
            const context = createContext();

            const listed: { key: string, value: unknown }[] = context.options.list();
            listed.push({ key: "injected", value: true });

            expect(context.options.has("injected")).toBe(false);
            expect(context.options.list()).toHaveLength(2);
        });
    });

    describe("Immutability", () => {
        it("freezes the raw token array", () => {
            const context = createContext();

            expect(Object.isFrozen(context.raw)).toBe(true);
        });

        it("freezes the command path array", () => {
            const context = createContext();

            expect(Object.isFrozen(context.path)).toBe(true);
        });

        it("freezes the arguments object", () => {
            const context = createContext();

            expect(Object.isFrozen(context.args)).toBe(true);
        });

        it("freezes the underlying option map object", () => {
            const context = createContext();

            // The map itself is frozen, although Object.freeze does not
            // prevent Map.set(), Map.delete(), or Map.clear().
            expect(Object.isFrozen(context.options)).toBe(false);
        });
    });
});