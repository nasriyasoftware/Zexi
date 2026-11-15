import { constructOptions } from "@/core/cli/kernal/assets/runner/helpers";

describe("constructOptions", () => {
    it("normalizes option names and maps values", () => {
        const result = constructOptions([
            { name: "My-Option", value: "value-1", raw: "--My-Option" },
            { name: "v", value: true, raw: "-v" },
            { name: "debug", raw: "--debug" },
        ]);

        expect(result).toEqual({
            // @ts-ignore
            'my-option': {
                id: 'my-option',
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

    it("throws with appended raw input when option name is invalid", () => {
        expect(() =>
            constructOptions([{ name: "1bad", value: "x", raw: "--1bad=x" }]),
        ).toThrow("Must start with a letter | Input: --1bad=x");
    });
});
