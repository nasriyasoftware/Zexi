import ZexiTerminalInteraction from "@/core/terminal/interaction/terminal.interaction";
import ZexiTerminalInteractionsCore from "@/core/terminal/interaction/core/interactions/terminal.interactions.core";

import {
    ConfirmFeature,
    ConfirmInlineFeature,
    PromptFeature,
    SelectionFeature
} from "@/core/terminal/interaction/features";

import type TerminalCell from "@/core/terminal/screen/tom/cells/terminal.cell";
import type { TerminalConfirmOptions, TerminalSelectionOptions, SelectionResult } from "@/core/terminal/interaction/features";

describe("ZexiTerminalInteraction", () => {
    let core: ZexiTerminalInteractionsCore;
    let interaction: ZexiTerminalInteraction;

    let createEntry: ReturnType<typeof mock>;

    let promptSpy: ReturnType<typeof spyOn>;
    let confirmInlineSpy: ReturnType<typeof spyOn>;
    let confirmSpy: ReturnType<typeof spyOn>;
    let selectSpy: ReturnType<typeof spyOn>;

    beforeEach(() => {
        createEntry = mock();

        core = {
            createEntry
        } as unknown as ZexiTerminalInteractionsCore;

        interaction = new ZexiTerminalInteraction(core);

        promptSpy = spyOn(PromptFeature, "prompt");
        confirmInlineSpy = spyOn(ConfirmInlineFeature, "confirmInline");
        confirmSpy = spyOn(ConfirmFeature, "confirm");
        selectSpy = spyOn(SelectionFeature, "select");
    });

    afterEach(() => {
        promptSpy.mockRestore();
        confirmInlineSpy.mockRestore();
        confirmSpy.mockRestore();
        selectSpy.mockRestore();
    });

    describe("createEntry", () => {
        it("should forward the supplied arguments to the interaction core", async () => {
            const args = [
                { template: "Progress: ${value}", params: { value: 50 } },
                { log: true, level: "info" }
            ] as Parameters<typeof interaction.createEntry>;

            const entry = {} as TerminalCell;
            createEntry.mockResolvedValue(entry);

            await interaction.createEntry(...args);

            expect(createEntry).toHaveBeenCalledTimes(1);
            expect(createEntry).toHaveBeenCalledWith(...args);
        });

        it("should return the entry created by the interaction core", async () => {
            const entry = {} as TerminalCell;
            createEntry.mockResolvedValue(entry);

            expect(
                interaction.createEntry({ value: "Loading..." })
            ).resolves.toBe(entry);
        });

        it("should propagate entry creation errors", async () => {
            const error = new Error("Entry creation failed");
            createEntry.mockRejectedValue(error);

            expect(
                interaction.createEntry({ value: "Loading..." })
            ).rejects.toBe(error);
        });
    });

    describe("prompt", () => {
        it("should delegate to PromptFeature with the owning core", async () => {
            const options: Parameters<ZexiTerminalInteraction["prompt"]>[0] = {
                message: "Enter your name:",
                privacy: "password"
            };

            promptSpy.mockResolvedValue("John");

            await interaction.prompt(options);

            expect(promptSpy).toHaveBeenCalledTimes(1);
            expect(promptSpy).toHaveBeenCalledWith(core, options);
        });

        it("should return the result from PromptFeature", async () => {
            promptSpy.mockResolvedValue("John");

            expect(
                interaction.prompt({ message: "Name:" })
            ).resolves.toBe("John");
        });

        it("should preserve a null result from PromptFeature", async () => {
            promptSpy.mockResolvedValue(null);

            expect(
                interaction.prompt()
            ).resolves.toBeNull();
        });

        it("should propagate errors from PromptFeature", async () => {
            const error = new Error("Prompt failed");
            promptSpy.mockRejectedValue(error);

            expect(
                interaction.prompt()
            ).rejects.toBe(error);
        });
    });

    describe("confirmInline", () => {
        it("should delegate to ConfirmInlineFeature with the owning core", async () => {
            const message = "Continue?";
            const options = { default: true, timeoutAfter: 5000 };

            confirmInlineSpy.mockResolvedValue(true);

            await interaction.confirmInline(message, options);

            expect(confirmInlineSpy).toHaveBeenCalledTimes(1);
            expect(confirmInlineSpy).toHaveBeenCalledWith(
                core,
                message,
                options
            );
        });

        it("should return the result from ConfirmInlineFeature", async () => {
            confirmInlineSpy.mockResolvedValue(true);

            expect(
                interaction.confirmInline("Continue?")
            ).resolves.toBe(true);
        });

        it("should preserve a false result from ConfirmInlineFeature", async () => {
            confirmInlineSpy.mockResolvedValue(false);

            expect(
                interaction.confirmInline("Continue?")
            ).resolves.toBe(false);
        });

        it("should preserve a null result from ConfirmInlineFeature", async () => {
            confirmInlineSpy.mockResolvedValue(null);

            expect(
                interaction.confirmInline("Continue?")
            ).resolves.toBeNull();
        });

        it("should propagate errors from ConfirmInlineFeature", async () => {
            const error = new Error("Confirmation failed");
            confirmInlineSpy.mockRejectedValue(error);

            expect(
                interaction.confirmInline("Continue?")
            ).rejects.toBe(error);
        });
    });

    describe("confirm", () => {
        it("should delegate to ConfirmFeature with the owning core", async () => {
            const message = "Continue?";
            const options: TerminalConfirmOptions = {
                choices: {
                    default: 'confirm'
                },
                timeoutAfter: 5000
            };

            confirmSpy.mockResolvedValue(true);

            await interaction.confirm(message, options);

            expect(confirmSpy).toHaveBeenCalledTimes(1);
            expect(confirmSpy).toHaveBeenCalledWith(
                core,
                message,
                options
            );
        });

        it("should return the result from ConfirmFeature", async () => {
            confirmSpy.mockResolvedValue(true);

            expect(
                interaction.confirm("Continue?")
            ).resolves.toBe(true);
        });

        it("should preserve a false result from ConfirmFeature", async () => {
            confirmSpy.mockResolvedValue(false);

            expect(
                interaction.confirm("Continue?")
            ).resolves.toBe(false);
        });

        it("should preserve a null result from ConfirmFeature", async () => {
            confirmSpy.mockResolvedValue(null);

            expect(
                interaction.confirm("Continue?")
            ).resolves.toBeNull();
        });

        it("should propagate errors from ConfirmFeature", async () => {
            const error = new Error("Confirmation failed");
            confirmSpy.mockRejectedValue(error);

            expect(
                interaction.confirm("Continue?")
            ).rejects.toBe(error);
        });
    });

    describe("select", () => {
        it("should delegate to SelectionFeature with the owning core", async () => {
            const options: TerminalSelectionOptions = {
                message: "Choose an environment:",
                choices: ["Development", "Production"]
            };

            const result = {
                status: "success",
                selected: [
                    { id: "development", label: "Development" }
                ]
            } as SelectionResult;

            selectSpy.mockResolvedValue(result);

            await interaction.select(options);

            expect(selectSpy).toHaveBeenCalledTimes(1);
            expect(selectSpy).toHaveBeenCalledWith(core, options);
        });

        it("should return the result from SelectionFeature", async () => {
            const result = {
                status: "success",
                selected: [
                    { id: "development", label: "Development" }
                ]
            } as SelectionResult;

            selectSpy.mockResolvedValue(result);

            expect(
                interaction.select({
                    message: "Choose an environment:",
                    choices: ["Development", "Production"]
                })
            ).resolves.toBe(result);
        });

        it("should preserve a cancellation result from SelectionFeature", async () => {
            const result = {
                status: "cancelled",
                type: "soft"
            } as SelectionResult;

            selectSpy.mockResolvedValue(result);

            expect(
                interaction.select({
                    message: "Choose an environment:",
                    choices: ["Development", "Production"]
                })
            ).resolves.toBe(result);
        });

        it("should propagate errors from SelectionFeature", async () => {
            const error = new Error("Selection failed");
            selectSpy.mockRejectedValue(error);

            expect(
                interaction.select({
                    message: "Choose an environment:",
                    choices: ["Development", "Production"]
                })
            ).rejects.toBe(error);
        });
    });
});