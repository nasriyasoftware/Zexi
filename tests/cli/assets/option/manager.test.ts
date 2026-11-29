import CLIOption from "@/core/cli/kernal/assets/option/option";
import CLIOptionManager from "@/core/cli/kernal/assets/option/manager";
import { OptionAbbrev, OptionName } from "@/core/cli/kernal/types/types";

describe("CLIOptionManager", () => {
    let manager: CLIOptionManager;

    const createOption = (
        name: string,
        abbrev?: string
    ) => {
        return new CLIOption({
            name,
            ...(abbrev !== undefined ? { abbrev } : {})
        });
    };

    beforeEach(() => {
        manager = new CLIOptionManager();
    });

    describe("find", () => {
        it("returns null when no options are registered", () => {
            expect(manager.find(["verbose" as OptionName])).toBeNull();
        });

        it("returns null when the supplied identifiers are empty", () => {
            manager.add(createOption("verbose", "v"));

            expect(manager.find([])).toBeNull();
        });

        it("finds an option by its full name", () => {
            const option = createOption("verbose", "v");
            manager.add(option);

            expect(manager.find(["verbose" as OptionName])).toBe(option);
        });

        it("finds an option by its abbreviation", () => {
            const option = createOption("verbose", "v");
            manager.add(option);

            expect(manager.find(["v" as OptionAbbrev])).toBe(option);
        });

        it("returns null when no identifier matches", () => {
            manager.add(createOption("verbose", "v"));

            expect(manager.find(["quiet" as OptionName])).toBeNull();
        });

        it("matches identifiers exactly and case-sensitively", () => {
            const option = createOption("verbose", "v");
            manager.add(option);

            expect(manager.find(["Verbose" as OptionName])).toBeNull();
            expect(manager.find(["V" as OptionAbbrev])).toBeNull();
        });

        it("does not normalize identifiers during lookup", () => {
            const option = createOption("verbose", "v");
            manager.add(option);

            expect(manager.find([" VERBOSE " as OptionName])).toBeNull();
        });

        it("does not match an undefined abbreviation", () => {
            const option = createOption("verbose");
            manager.add(option);

            expect(manager.find(["v" as OptionAbbrev])).toBeNull();
        });

        it("finds an option when multiple identifiers are supplied", () => {
            const option = createOption("verbose", "v");
            manager.add(option);

            expect(manager.find(["unknown" as OptionName, "v" as OptionAbbrev])).toBe(option);
        });

        it("handles duplicate lookup identifiers", () => {
            const option = createOption("verbose", "v");
            manager.add(option);

            const name = "verbose" as OptionName;
            const abbrev = "v" as OptionAbbrev;

            expect(manager.find([abbrev, abbrev, name, abbrev])).toBe(option);
        });

        it("returns the first registered matching option when identifiers match different options", () => {
            const first = createOption("verbose", "v");
            const second = createOption("quiet", "q");

            manager.add(first);
            manager.add(second);

            expect(manager.find(["q" as OptionAbbrev, "verbose" as OptionName])).toBe(first);
        });

        it("returns the original registered option instance", () => {
            const option = createOption("verbose", "v");
            manager.add(option);

            const result = manager.find(["verbose" as OptionName]);

            expect(result).toBe(option);
        });

        it("does not find an option through its command-line-prefixed name", () => {
            const option = createOption("verbose", "v");
            manager.add(option);

            expect(manager.find(["--verbose"] as any)).toBeNull();
        });

        it("does not find an option through its command-line-prefixed abbreviation", () => {
            const option = createOption("verbose", "v");
            manager.add(option);

            expect(manager.find(["-v"] as any)).toBeNull();
        });
    });

    describe("add", () => {
        it("registers an option", () => {
            const option = createOption("verbose");

            manager.add(option);

            expect(manager.find(["verbose" as OptionName])).toBe(option);
        });

        it("registers an option with an abbreviation", () => {
            const option = createOption("verbose", "v");

            manager.add(option);

            expect(manager.find(["verbose" as OptionName])).toBe(option);
            expect(manager.find(["v" as OptionAbbrev])).toBe(option);
        });

        it("stores the original option instance", () => {
            const option = createOption("verbose", "v");

            manager.add(option);

            expect(manager.list()[0]).toBe(option);
        });

        it("allows multiple options with unique identifiers", () => {
            const verbose = createOption("verbose", "v");
            const quiet = createOption("quiet", "q");
            const output = createOption("output", "o");

            manager.add(verbose);
            manager.add(quiet);
            manager.add(output);

            expect(manager.list()).toEqual([
                verbose,
                quiet,
                output
            ]);
        });

        it("rejects an option whose name conflicts with an existing name", () => {
            const first = createOption("verbose", "v");
            const duplicate = createOption("verbose", "x");

            manager.add(first);

            expect(() => manager.add(duplicate)).toThrow('Option with name "verbose" or abbreviation "x" already exists');

            expect(manager.list()).toEqual([first]);
        });

        it("rejects an option whose name conflicts with an existing abbreviation", () => {
            const first = createOption("verbose", "v");
            const duplicate = createOption("v", "x");

            manager.add(first);

            expect(() => manager.add(duplicate)).toThrow('Option with name "v" or abbreviation "x" already exists');

            expect(manager.list()).toEqual([first]);
        });

        it("rejects an option whose abbreviation conflicts with an existing name", () => {
            const first = createOption("output");
            const duplicate = createOption("output", "o");

            manager.add(first);

            expect(() => manager.add(duplicate)).toThrow(
                'Option with name "output" already exists'
            );

            expect(manager.list()).toEqual([first]);
        });

        it("rejects an option whose abbreviation conflicts with an existing abbreviation", () => {
            const first = createOption("verbose", "v");
            const duplicate = createOption("quiet", "v");

            manager.add(first);

            expect(() => manager.add(duplicate)).toThrow(
                'Option with name "quiet" or abbreviation "v" already exists'
            );

            expect(manager.list()).toEqual([first]);
        });

        it("does not register an option after a duplicate conflict", () => {
            const first = createOption("verbose", "v");
            const duplicate = createOption("verbose", "x");

            manager.add(first);

            expect(() => manager.add(duplicate)).toThrow();
            expect(manager.list()).toHaveLength(1);
            expect(manager.find(["verbose" as OptionName])).toBe(first);
            expect(manager.find(["x" as OptionAbbrev])).toBeNull();
        });

        it("allows options without abbreviations to be registered independently", () => {
            const first = createOption("verbose");
            const second = createOption("quiet");

            manager.add(first);
            manager.add(second);

            expect(manager.list()).toEqual([first, second]);
        });

        it("allows an abbreviation to be used as a name only when it does not conflict", () => {
            const first = createOption("verbose", "v");
            const second = createOption("quiet", "q");

            manager.add(first);
            manager.add(second);

            expect(manager.find(["v" as OptionAbbrev])).toBe(first);
            expect(manager.find(["q" as OptionAbbrev])).toBe(second);
        });

        it("preserves registration order", () => {
            const first = createOption("first");
            const second = createOption("second");
            const third = createOption("third");

            manager.add(first);
            manager.add(second);
            manager.add(third);

            expect(manager.list()).toEqual([
                first,
                second,
                third
            ]);
        });
    });

    describe("list", () => {
        it("returns an empty array when no options are registered", () => {
            expect(manager.list()).toEqual([]);
        });

        it("returns all registered options", () => {
            const first = createOption("first", "f");
            const second = createOption("second", "s");

            manager.add(first);
            manager.add(second);

            expect(manager.list()).toEqual([first, second]);
        });

        it("returns a new array on every call", () => {
            manager.add(createOption("verbose", "v"));

            const first = manager.list();
            const second = manager.list();

            expect(first).not.toBe(second);
            expect(first).toEqual(second);
        });

        it("does not allow modifications to the returned array to affect the manager", () => {
            const first = createOption("first");
            const second = createOption("second");

            manager.add(first);
            manager.add(second);

            const result = manager.list();

            result.pop();

            expect(manager.list()).toEqual([first, second]);
        });

        it("does not allow clearing the returned array to clear the manager", () => {
            const first = createOption("first");
            const second = createOption("second");

            manager.add(first);
            manager.add(second);

            const result = manager.list();

            result.length = 0;

            expect(manager.list()).toEqual([first, second]);
        });

        it("retains the original option references in the returned array", () => {
            const option = createOption("verbose", "v");

            manager.add(option);

            const result = manager.list();

            expect(result[0]).toBe(option);
        });
    });

    describe("instance isolation", () => {
        it("keeps registrations independent between manager instances", () => {
            const firstManager = new CLIOptionManager();
            const secondManager = new CLIOptionManager();

            const option = createOption("verbose", "v");

            firstManager.add(option);

            expect(firstManager.find(["verbose" as OptionName])).toBe(option);
            expect(secondManager.find(["verbose" as OptionName])).toBeNull();
            expect(firstManager.list()).toEqual([option]);
            expect(secondManager.list()).toEqual([]);
        });
    });
});