
import { normalizeName } from "../../../utils/utils";
import type { OptionID } from "../../../types/types";
import type { CLIOptionToken, ConstructedOption, OptionsConstructionsResult } from "../types";

export function constructOptions(optionsTokens: CLIOptionToken[]): OptionsConstructionsResult {
    const options: OptionsConstructionsResult = {};

    for (const option of optionsTokens) {
        const constructedOption = constructOption(option);
        options[constructedOption.id] = constructedOption;
    }

    return options;
}

function constructOption<T extends CLIOptionToken>(option: T): ConstructedOption<T> {
    try {
        const key = normalizeName<OptionID>(option.name);
        return {
            id: key,
            value: option.value,
            raw: option.raw,
            negated: typeof option.negated === 'boolean' ? option.negated : false
        }
    } catch (error) {
        if (error instanceof Error) {
            error.message = `${error.message} | Input: ${option.raw}`;
        }

        throw error;
    }
}