import CLIOption from "@/core/cli/kernal/assets/option/option";
import { ZexiOptionPreservedNamesOverrideSymbol } from "@/core/cli/kernal/assets/keys";
import type { OptionAbbrev, OptionName } from "@/core/cli/kernal/types/types";

describe("CLIOption", () => {
    describe("constructor", () => {
        it("creates an option with its required name", () => {
            const option = new CLIOption({
                name: "verbose"
            });

            expect(option.name).toBe("verbose" as OptionName);
        });

        it("rejects a non-record configuration", () => {
            expect(() => {
                new CLIOption(null as any);
            }).toThrow(TypeError);
        });

        it("rejects a configuration without a name", () => {
            expect(() => {
                new CLIOption({} as any);
            }).toThrow("Option name is required");
        });

        it("normalizes the option name", () => {
            const option = new CLIOption({
                name: "verbose"
            });

            expect(option.name).toBe("verbose" as OptionName);
        });

        it("accepts an abbreviation", () => {
            const option = new CLIOption({
                name: "verbose",
                abbrev: "v"
            });

            expect(option.abbrev).toBe("v" as OptionAbbrev);
        });

        it("rejects an abbreviation longer than one character", () => {
            expect(() => {
                new CLIOption({
                    name: "verbose",
                    abbrev: "verb"
                });
            }).toThrow("Abbreviation must be a single character");
        });

        it("trims the option description", () => {
            const option = new CLIOption({
                name: "verbose",
                description: "  Enable verbose output.  "
            });

            expect(option.description).toBe("Enable verbose output.");
        });

        it("rejects a non-string description", () => {
            expect(() => {
                new CLIOption({
                    name: "verbose",
                    description: 123
                } as any);
            }).toThrow(TypeError);
        });

        it("rejects an empty description", () => {
            expect(() => {
                new CLIOption({
                    name: "verbose",
                    description: ""
                });
            }).toThrow(RangeError);
        });

        it("rejects a description containing only whitespace", () => {
            expect(() => {
                new CLIOption({
                    name: "verbose",
                    description: "   "
                });
            }).toThrow(RangeError);
        });

        it("accepts a required option", () => {
            const option = new CLIOption({
                name: "output",
                required: true
            });

            expect(option.required).toBe(true);
        });

        it("rejects a non-boolean required value", () => {
            expect(() => {
                new CLIOption({
                    name: "output",
                    required: "yes"
                } as any);
            }).toThrow(TypeError);
        });

        it("accepts a supported data type", () => {
            const option = new CLIOption({
                name: "count",
                dataType: "number"
            });

            expect(option.dataType).toBe("number");
        });

        it("rejects a non-string data type", () => {
            expect(() => {
                new CLIOption({
                    name: "count",
                    dataType: 123
                } as any);
            }).toThrow(TypeError);
        });

        it("rejects an unsupported data type", () => {
            expect(() => {
                new CLIOption({
                    name: "count",
                    dataType: "array"
                } as any);
            }).toThrow(RangeError);
        });
    });

    describe("default configuration", () => {
        it("defaults the data type to string", () => {
            const option = new CLIOption({
                name: "output"
            });

            expect(option.dataType).toBe("string");
        });

        it("defaults required to false", () => {
            const option = new CLIOption({
                name: "output"
            });

            expect(option.required).toBe(false);
        });

        it("defaults abbreviation to undefined", () => {
            const option = new CLIOption({
                name: "output"
            });

            expect(option.abbrev).toBeUndefined();
        });

        it("defaults description to undefined", () => {
            const option = new CLIOption({
                name: "output"
            });

            expect(option.description).toBeUndefined();
        });

        it("defaults defaultValue to undefined", () => {
            const option = new CLIOption({
                name: "output"
            });

            expect(option.defaultValue).toBeUndefined();
        });
    });

    describe("defaultValue", () => {
        it("accepts a string default value for a string option", () => {
            const option = new CLIOption({
                name: "output",
                dataType: "string",
                defaultValue: "dist"
            });

            expect(option.defaultValue).toBe("dist");
        });

        it("accepts a number default value for a number option", () => {
            const option = new CLIOption({
                name: "count",
                dataType: "number",
                defaultValue: 10
            });

            expect(option.defaultValue).toBe(10);
        });

        it("accepts a boolean default value for a boolean option", () => {
            const option = new CLIOption({
                name: "verbose",
                dataType: "boolean",
                defaultValue: false
            });

            expect(option.defaultValue).toBe(false);
        });

        it("accepts a Date default value for a date option", () => {
            const date = new Date("2026-01-01T00:00:00.000Z");

            const option = new CLIOption({
                name: "created-after",
                dataType: "date",
                defaultValue: date
            });

            expect(option.defaultValue).toBe(date);
        });

        it("rejects a non-string default value for a string option", () => {
            expect(() => {
                new CLIOption({
                    name: "output",
                    dataType: "string",
                    defaultValue: 123
                } as any);
            }).toThrow(TypeError);
        });

        it("rejects a non-number default value for a number option", () => {
            expect(() => {
                new CLIOption({
                    name: "count",
                    dataType: "number",
                    defaultValue: "10"
                } as any);
            }).toThrow(TypeError);
        });

        it("rejects a non-boolean default value for a boolean option", () => {
            expect(() => {
                new CLIOption({
                    name: "verbose",
                    dataType: "boolean",
                    defaultValue: "true"
                } as any);
            }).toThrow(TypeError);
        });

        it("rejects a non-Date default value for a date option", () => {
            expect(() => {
                new CLIOption({
                    name: "created-after",
                    dataType: "date",
                    defaultValue: "2026-01-01"
                } as any);
            }).toThrow(TypeError);
        });

        it("validates the default value against the explicitly configured data type", () => {
            expect(() => {
                new CLIOption({
                    name: "count",
                    dataType: "number",
                    defaultValue: "10"
                } as any);
            }).toThrow(
                "The option defaultValue (when provided) must match the option dataType (number), instead got string"
            );
        });
    });

    describe("preserved identifiers", () => {
        it("rejects the reserved option name help", () => {
            expect(() => {
                new CLIOption({
                    name: "help"
                });
            }).toThrow('The option name "help" is reserved');
        });

        it("rejects the reserved abbreviation h", () => {
            expect(() => {
                new CLIOption({
                    name: "verbose",
                    abbrev: "h"
                });
            }).toThrow('The option abbreviation "h" is reserved');
        });

        it("allows the reserved option name with the authorization token", () => {
            const option = new CLIOption(
                {
                    name: "help"
                },
                ZexiOptionPreservedNamesOverrideSymbol
            );

            expect(option.name).toBe("help" as OptionName);
        });

        it("allows the reserved abbreviation with the authorization token", () => {
            const option = new CLIOption(
                {
                    name: "verbose",
                    abbrev: "h"
                },
                ZexiOptionPreservedNamesOverrideSymbol
            );

            expect(option.abbrev).toBe("h" as OptionAbbrev);
        });

        it("allows both reserved identifiers with the authorization token", () => {
            const option = new CLIOption(
                {
                    name: "help",
                    abbrev: "h",
                    dataType: "boolean",
                    defaultValue: false
                },
                ZexiOptionPreservedNamesOverrideSymbol
            );

            expect(option.name).toBe("help" as OptionName);
            expect(option.abbrev).toBe("h" as OptionAbbrev);
            expect(option.dataType).toBe("boolean");
            expect(option.defaultValue).toBe(false);
        });

        it("does not allow an unrelated symbol to bypass reserved-name validation", () => {
            expect(() => {
                new CLIOption(
                    {
                        name: "help"
                    },
                    Symbol("authorization")
                );
            }).toThrow('The option name "help" is reserved');
        });

        it("does not allow an unrelated symbol to bypass reserved-abbreviation validation", () => {
            expect(() => {
                new CLIOption(
                    {
                        name: "verbose",
                        abbrev: "h"
                    },
                    Symbol("authorization")
                );
            }).toThrow('The option abbreviation "h" is reserved');
        });

        it("does not allow the authorization token to bypass abbreviation validation", () => {
            expect(() => {
                new CLIOption(
                    {
                        name: "verbose",
                        abbrev: "verb"
                    },
                    ZexiOptionPreservedNamesOverrideSymbol
                );
            }).toThrow("Abbreviation must be a single character");
        });

        it("does not allow the authorization token to bypass default-value validation", () => {
            expect(() => {
                new CLIOption(
                    {
                        name: "help",
                        dataType: "boolean",
                        defaultValue: "false"
                    } as any,
                    ZexiOptionPreservedNamesOverrideSymbol
                );
            }).toThrow(TypeError);
        });
    });

    describe("getters", () => {
        it("returns the configured name", () => {
            const option = new CLIOption({
                name: "verbose"
            });

            expect(option.name).toBe("verbose" as OptionName);
        });

        it("returns the configured abbreviation", () => {
            const option = new CLIOption({
                name: "verbose",
                abbrev: "v"
            });

            expect(option.abbrev).toBe("v" as OptionAbbrev);
        });

        it("returns the configured description", () => {
            const option = new CLIOption({
                name: "verbose",
                description: "Enable verbose output."
            });

            expect(option.description).toBe("Enable verbose output.");
        });

        it("returns the configured data type", () => {
            const option = new CLIOption({
                name: "count",
                dataType: "number"
            });

            expect(option.dataType).toBe("number");
        });

        it("returns the configured required state", () => {
            const option = new CLIOption({
                name: "output",
                required: true
            });

            expect(option.required).toBe(true);
        });

        it("returns the configured default value", () => {
            const option = new CLIOption({
                name: "output",
                defaultValue: "dist"
            });

            expect(option.defaultValue).toBe("dist");
        });

        it("returns the original Date instance as the default value", () => {
            const date = new Date("2026-01-01T00:00:00.000Z");

            const option = new CLIOption({
                name: "created-after",
                dataType: "date",
                defaultValue: date
            });

            expect(option.defaultValue).toBe(date);
        });
    });
});