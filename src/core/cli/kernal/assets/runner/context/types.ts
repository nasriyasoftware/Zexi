import type CLICommand from "../../command/core/cli.command";

export type AppRunnerCTXData = {
    raw: string[];
    appCMD: CLICommand<'static'>;
}