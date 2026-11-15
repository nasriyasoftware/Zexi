import { Brand } from "../../../../types/types";

export type CommandName = Brand<string, "CommandName">;
export type OptionName = Brand<string, "OptionName">;
export type OptionAbbrev = Brand<string, "OptionAbbrev">;
export type OptionID = OptionName | OptionAbbrev;