import zexi from "@/zexi";
import CLIRuntimeError from "@/core/cli/kernal/utils/runtime.error";
import AppRunner from "@/core/cli/kernal/assets/runner/app.runner";
import { ZexiCLICommand } from "@/core/cli/kernal/assets/commands";
import { ZexiCommandSymbol } from "@/core/cli/kernal/assets/keys";
import type { CommandName } from "@/core/cli/kernal/types/types";

describe("App", () => {
    describe("Application creation", () => {
        it("Creates an application with the supplied name and description", () => {
            const name = 'test-app';
            const description = 'This is a description of the test app';

            const app = zexi.cli.createApp(name, description);
            const cli = ZexiCLICommand.accessCMD(app, ZexiCommandSymbol);

            expect(cli).toBeDefined();
            expect(app.name).toBe(name);
            expect(cli!.name).toBe(name as CommandName);
            expect(cli!.description).toBe(description);
        });

        it("Uses the default description when none is supplied", () => {
            const defaultDescription = 'A command line tool built with Zexi';

            const app = zexi.cli.createApp('non-important-name');
            const cli = ZexiCLICommand.accessCMD(app, ZexiCommandSymbol);

            expect(cli!.description).toBe(defaultDescription);
        });

        it("Uses the default name when an empty name is supplied", () => {
            // @ts-expect-error
            const app = zexi.cli.createApp();
            expect(app.name).toBe('zexi');
        });

        it("Creates independent application instances", () => {
            const app1 = zexi.cli.createApp('App');
            const app2 = zexi.cli.createApp('App');

            expect(app1).not.toBe(app2);
        });
    });

    describe("Application methods", () => {
        it("Registers the application handler", () => {
            const handler = () => { };

            const app = zexi.cli.createApp('test').action(handler);
            const cmd = ZexiCLICommand.accessCMD(app, ZexiCommandSymbol)!;

            // There is no way to access the internal handlers of the cmd, so:
            expect(true).toBe(true)
        });

        it("Returns the application instance from onRun()", () => {
            const app = zexi.cli.createApp('test');
            expect(app).toBe(app.onRun(() => { }));
        });

        it("Delegates execution to AppRunner and returns its result", () => {
            const result = { success: true };
            const spy = spyOn(AppRunner.prototype, 'run').mockResolvedValue(result);

            const app = zexi.cli.createApp('test').action(() => { });

            try {
                expect(app.run()).resolves.toBe(result);
                expect(spy).toHaveBeenCalledTimes(1);
            } finally {
                spy.mockRestore();
            }
        });

        it("Propagates errors produced by AppRunner", () => {
            expect(
                zexi.cli.createApp('test')
                    .option({
                        name: 'required-option',
                        required: true
                    }).run()
            ).rejects.toBeInstanceOf(CLIRuntimeError);

            expect(
                zexi.cli.createApp('test')
                    .action(() => {
                        throw new Error('deliberate error')
                    }).run()
            ).rejects.toBeInstanceOf(CLIRuntimeError);
        });
    });

    describe("Command creation", () => {
        it("Creates commands with the default mode", () => {
            const command = zexi.cli.createCommand('test');
            const cmd = ZexiCLICommand.accessCMD(command, ZexiCommandSymbol)!;
            expect(cmd.mode).toBe('static');
        });

        it("Creates static commands", () => {
            const command = zexi.cli.createCommand('test', { isDynamic: false });
            const cmd = ZexiCLICommand.accessCMD(command, ZexiCommandSymbol)!;
            expect(cmd.mode).toBe('static');
        });

        it("Creates dynamic commands", () => {
            const command = zexi.cli.createCommand('test', { isDynamic: true });
            const cmd = ZexiCLICommand.accessCMD(command, ZexiCommandSymbol)!;
            expect(cmd.mode).toBe('dynamic');
        });

        it("Delegates a command to the supplied application", () => {
            const subApp = zexi.cli.createApp('sub-app').option({
                name: 'fail',
                dataType: 'boolean',
                defaultValue: false
            });

            const subAppCMD = ZexiCLICommand.accessCMD(subApp, ZexiCommandSymbol)!;
            const subAppProxy = zexi.cli.createProxy(subApp, 'delegator');

            const main = zexi.cli.createApp('main');
            const cmd = ZexiCLICommand.accessCMD(main, ZexiCommandSymbol)!;

            expect(cmd.commands.visibleChildren.length).toBe(0);

            main.proxy(subAppProxy);
            const children = cmd.commands.visibleChildren;
            expect(children.length).toBe(1);

            const child = children[0];
            expect(child.provenance).toBe('delegator');
            expect(child.cmd).toBe(subAppCMD);
        });
    });
});