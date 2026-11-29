import type { ZexiCLICommand } from "./core";
import type { ZexiCLIProxy } from "./proxy";

export * from "./core/types";
export * from "./proxy/types";
export type ZexiCommand = ZexiCLICommand | ZexiCLIProxy;