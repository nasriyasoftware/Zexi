import CLIOption from "@/core/cli/kernal/assets/option/option";
import OptionData from "@/core/cli/kernal/assets/option/option.data";
import type { OptionAbbrev, OptionName } from "@/core/cli/kernal/types/types";

describe("OptionData", () => {
    describe("constructor", () => {
        it("creates an OptionData instance", () => {
            const definition = new CLIOption({
                name: "verbose",
                dataType: "boolean"
            });

            const data = new OptionData(definition, true);

            expect(data).toBeInstanceOf(OptionData);
        });

        it("retains the supplied option definition", () => {
            const definition = new CLIOption({
                name: "verbose",
                dataType: "boolean"
            });

            const data = new OptionData(definition, true);

            expect(data.definition).toBe(definition);
        });

        it("retains the supplied runtime value", () => {
            const definition = new CLIOption({
                name: "verbose",
                dataType: "boolean"
            });

            const data = new OptionData(definition, true);

            expect(data.value).toBe(true);
        });

        it("does not validate the runtime value against the option data type", () => {
            const definition = new CLIOption({
                name: "verbose",
                dataType: "boolean"
            });

            const data = new OptionData(definition, "not a boolean");

            expect(data.definition).toBe(definition);
            expect(data.value).toBe("not a boolean");
        });

        it("accepts undefined as the runtime value", () => {
            const definition = new CLIOption({
                name: "output"
            });

            const data = new OptionData(definition, undefined);

            expect(data.value).toBeUndefined();
        });

        it("accepts null as the runtime value", () => {
            const definition = new CLIOption({
                name: "output"
            });

            const data = new OptionData(definition, null);

            expect(data.value).toBeNull();
        });

        it("retains object values by reference", () => {
            const definition = new CLIOption({
                name: "config"
            });

            const value = {
                output: "dist",
                minify: true
            };

            const data = new OptionData(definition, value);

            expect(data.value).toBe(value);
        });

        it("retains array values by reference", () => {
            const definition = new CLIOption({
                name: "files"
            });

            const value = ["index.ts", "app.ts"];

            const data = new OptionData(definition, value);

            expect(data.value).toBe(value);
        });

        it("retains Date values by reference", () => {
            const definition = new CLIOption({
                name: "created-after",
                dataType: "date"
            });

            const value = new Date("2026-01-01T00:00:00.000Z");
            const data = new OptionData(definition, value);

            expect(data.value).toBe(value);
        });
    });

    describe("definition", () => {
        it("returns the original option definition", () => {
            const definition = new CLIOption({
                name: "output",
                abbrev: "o",
                description: "Output directory",
                dataType: "string",
                required: true,
                defaultValue: "dist"
            });

            const data = new OptionData(definition, "build");

            expect(data.definition).toBe(definition);
        });

        it("exposes the definition metadata through the original instance", () => {
            const definition = new CLIOption({
                name: "output",
                abbrev: "o",
                description: "Output directory",
                dataType: "string",
                required: true,
                defaultValue: "dist"
            });

            const data = new OptionData(definition, "build");

            expect(data.definition.name).toBe("output" as OptionName);
            expect(data.definition.abbrev).toBe("o" as OptionAbbrev);
            expect(data.definition.description).toBe("Output directory");
            expect(data.definition.dataType).toBe("string");
            expect(data.definition.required).toBe(true);
            expect(data.definition.defaultValue).toBe("dist");
        });

        it("returns the same definition instance on repeated access", () => {
            const definition = new CLIOption({
                name: "verbose",
                dataType: "boolean"
            });

            const data = new OptionData(definition, true);

            expect(data.definition).toBe(data.definition);
        });
    });

    describe("value", () => {
        it("returns a string value", () => {
            const definition = new CLIOption({
                name: "output"
            });

            const data = new OptionData(definition, "dist");

            expect(data.value).toBe("dist");
        });

        it("returns a number value", () => {
            const definition = new CLIOption({
                name: "count",
                dataType: "number"
            });

            const data = new OptionData(definition, 10);

            expect(data.value).toBe(10);
        });

        it("returns a boolean value", () => {
            const definition = new CLIOption({
                name: "verbose",
                dataType: "boolean"
            });

            const data = new OptionData(definition, true);

            expect(data.value).toBe(true);
        });

        it("returns an object value without cloning it", () => {
            const definition = new CLIOption({
                name: "config"
            });

            const value = { enabled: true };
            const data = new OptionData(definition, value);

            expect(data.value).toBe(value);
        });

        it("reflects mutations made to a retained object value", () => {
            const definition = new CLIOption({
                name: "config"
            });

            const value = { enabled: true };
            const data = new OptionData(definition, value);

            value.enabled = false;

            expect(data.value).toBe(value);
            expect(data.value).toEqual({ enabled: false });
        });

        it("returns the same value on repeated access", () => {
            const definition = new CLIOption({
                name: "verbose",
                dataType: "boolean"
            });

            const data = new OptionData(definition, true);

            expect(data.value).toBe(data.value);
        });
    });

    describe("instance isolation", () => {
        it("keeps separate OptionData instances independent", () => {
            const definition = new CLIOption({
                name: "verbose",
                dataType: "boolean"
            });

            const first = new OptionData(definition, true);
            const second = new OptionData(definition, false);

            expect(first.definition).toBe(definition);
            expect(second.definition).toBe(definition);
            expect(first.value).toBe(true);
            expect(second.value).toBe(false);
        });

        it("allows different definitions to be associated with different values", () => {
            const verboseDefinition = new CLIOption({
                name: "verbose",
                dataType: "boolean"
            });

            const outputDefinition = new CLIOption({
                name: "output",
                dataType: "string"
            });

            const verbose = new OptionData(verboseDefinition, true);
            const output = new OptionData(outputDefinition, "dist");

            expect(verbose.definition).toBe(verboseDefinition);
            expect(verbose.value).toBe(true);

            expect(output.definition).toBe(outputDefinition);
            expect(output.value).toBe("dist");
        });
    });
});