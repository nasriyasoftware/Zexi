import AppRunnerContext from "@/core/cli/kernal/assets/runner/context/runner.ctx";
import TokensPointer from "@/core/cli/kernal/assets/runner/context/tokens.pointer";
import CLICommand from "@/core/cli/kernal/assets/commands/core/assets/cli.command";
import CLIOption from "@/core/cli/kernal/assets/option/option";
import OptionData from "@/core/cli/kernal/assets/option/option.data";

describe("AppRunnerContext", () => {
    let appCMD: CLICommand<"static">;

    const createContext = (raw: string[] = []) => {
        return new AppRunnerContext({
            appCMD,
            raw
        });
    };

    beforeEach(() => {
        appCMD = new CLICommand("test", "static");
    });

    describe("constructor", () => {
        it("stores the root command", () => {
            const context = createContext();

            expect(context.root).toBe(appCMD);
        });

        it("stores the raw tokens", () => {
            const raw = ["build", "--verbose"];
            const context = createContext(raw);

            expect(context.raw).toBe(raw);
            expect(context.raw).toEqual(["build", "--verbose"]);
        });

        it("freezes the supplied raw token array", () => {
            const raw = ["build", "--verbose"];

            createContext(raw);

            expect(Object.isFrozen(raw)).toBe(true);
            expect(Object.isFrozen(raw)).toBe(Object.isFrozen(createContext().raw));
        });

        it("creates a TokensPointer", () => {
            const context = createContext(["build"]);

            expect(context.pointer).toBeInstanceOf(TokensPointer);
        });

        it("creates a pointer over the supplied raw tokens", () => {
            const raw = ["build", "--verbose"];
            const context = createContext(raw);

            expect(context.pointer.remaining()).toEqual(raw);
        });

        it("initializes the words collection as an empty array", () => {
            const context = createContext();

            expect(context.words).toEqual([]);
        });

        it("initializes the options collection as an empty map", () => {
            const context = createContext();

            expect(context.options.size).toBe(0);
        });

        it("initializes the arguments-after-break collection as an empty array", () => {
            const context = createContext();

            expect(context.argsAfterBreak).toEqual([]);
        });

        it("initializes the error as undefined", () => {
            const context = createContext();

            expect(context.error).toBeUndefined();
        });
    });

    describe("raw", () => {
        it("exposes the original raw token array", () => {
            const raw = ["build", "--verbose"];
            const context = createContext(raw);

            expect(context.raw).toBe(raw);
        });

        it("prevents modification of the raw token array", () => {
            const context = createContext(["build"]);

            expect(() => {
                (context.raw as string[]).push("--verbose");
            }).toThrow(TypeError);
        });
    });

    describe("pointer", () => {
        it("exposes the same pointer instance on repeated access", () => {
            const context = createContext(["build"]);

            expect(context.pointer).toBe(context.pointer);
        });

        it("tracks consumption of the context's raw tokens", () => {
            const context = createContext(["build", "--verbose"]);

            expect(context.pointer.next()).toBe("build");
            expect(context.pointer.remaining()).toEqual(["--verbose"]);
        });
    });

    describe("words", () => {
        it("allows words to be appended", () => {
            const context = createContext();

            context.words.push("build");

            expect(context.words).toEqual(["build"]);
        });

        it("preserves the same words collection", () => {
            const context = createContext();
            const words = context.words;

            words.push("build");

            expect(context.words).toBe(words);
            expect(context.words).toEqual(["build"]);
        });
    });

    describe("options", () => {
        it("stores option data using its definition name as the key", () => {
            const context = createContext();

            const definition = new CLIOption({
                name: "verbose",
                abbrev: "v",
                dataType: "boolean"
            });

            const data = new OptionData(definition, true);

            context.options.set(data.definition.name, data);

            expect(context.options.get(data.definition.name)).toBe(data);
        });

        it("preserves the option definition and its associated value", () => {
            const context = createContext();

            const definition = new CLIOption({
                name: "verbose",
                abbrev: "v",
                dataType: "boolean"
            });

            const data = new OptionData(definition, true);

            context.options.set(data.definition.name, data);

            const stored = context.options.get(data.definition.name);

            expect(stored?.definition).toBe(definition);
            expect(stored?.value).toBe(true);
        });

        it("allows multiple options to be stored", () => {
            const context = createContext();

            const verboseDefinition = new CLIOption({
                name: "verbose",
                abbrev: "v",
                dataType: "boolean"
            });

            const outputDefinition = new CLIOption({
                name: "output",
                abbrev: "o",
                dataType: "string"
            });

            const verboseData = new OptionData(verboseDefinition, true);
            const outputData = new OptionData(outputDefinition, "dist");

            context.options.set(verboseData.definition.name, verboseData);
            context.options.set(outputData.definition.name, outputData);

            expect(context.options.size).toBe(2);
            expect(context.options.get(verboseData.definition.name)).toBe(verboseData);
            expect(context.options.get(outputData.definition.name)).toBe(outputData);
        });

        it("allows a later value to replace an existing option entry", () => {
            const context = createContext();

            const definition = new CLIOption({
                name: "verbose",
                abbrev: "v",
                dataType: "boolean"
            });

            const first = new OptionData(definition, false);
            const second = new OptionData(definition, true);

            context.options.set(first.definition.name, first);
            context.options.set(second.definition.name, second);

            expect(context.options.size).toBe(1);
            expect(context.options.get(second.definition.name)).toBe(second);
            expect(context.options.get(second.definition.name)?.value).toBe(true);
        });
    });

    describe("argsAfterBreak", () => {
        it("allows arguments to be appended", () => {
            const context = createContext();

            context.argsAfterBreak.push("--literal", "value");

            expect(context.argsAfterBreak).toEqual(["--literal", "value"]);
        });

        it("preserves the same arguments collection", () => {
            const context = createContext();
            const args = context.argsAfterBreak;

            args.push("value");

            expect(context.argsAfterBreak).toBe(args);
            expect(context.argsAfterBreak).toEqual(["value"]);
        });
    });

    describe("error", () => {
        it("allows an Error instance to be assigned", () => {
            const context = createContext();
            const error = new Error("Something went wrong");

            context.error = error;

            expect(context.error).toBe(error);
        });

        it("rejects values that are not Error instances", () => {
            const context = createContext();

            expect(() => {
                context.error = "Something went wrong" as unknown as Error;
            }).toThrow(TypeError);
        });

        it("rejects null", () => {
            const context = createContext();

            expect(() => {
                context.error = null as unknown as Error;
            }).toThrow(TypeError);
        });

        it("rejects assigning another error after one has already been assigned", () => {
            const context = createContext();

            context.error = new Error("First error");

            expect(() => {
                context.error = new Error("Second error");
            }).toThrow();
        });

        it("preserves the original error when a subsequent assignment is rejected", () => {
            const context = createContext();
            const original = new Error("First error");

            context.error = original;

            expect(() => {
                context.error = new Error("Second error");
            }).toThrow();

            expect(context.error).toBe(original);
        });
    });

    describe("instance isolation", () => {
        it("keeps the state of separate contexts independent", () => {
            const first = createContext(["first"]);
            const second = createContext(["second"]);

            first.words.push("build");
            first.argsAfterBreak.push("literal");

            const definition = new CLIOption({
                name: "verbose",
                abbrev: "v",
                dataType: "boolean"
            });

            const data = new OptionData(definition, true);

            first.options.set(data.definition.name, data);
            first.error = new Error("First context error");

            expect(second.raw).toEqual(["second"]);
            expect(second.words).toEqual([]);
            expect(second.argsAfterBreak).toEqual([]);
            expect(second.options.size).toBe(0);
            expect(second.error).toBeUndefined();
        });
    });
});