import terminalIO from "@/core/terminal/io";
import { PromptFeature } from "@/core/terminal/interaction/features";
import type { ZexiTerminalInteractionsCore } from "@/core/terminal/interaction/core/interactions";

describe("PromptFeature", () => {
    let entry: {
        template: string;
        updateParams: ReturnType<typeof mock>;
        finalize: ReturnType<typeof mock>;
    };

    let createEntry: ReturnType<typeof mock>;
    let core: ZexiTerminalInteractionsCore;
    let captureSpy: ReturnType<typeof spyOn>;

    const createTestEntry = () => ({
        template: "",
        updateParams: mock(),
        finalize: mock()
    });

    const run = (
        prompt?: Parameters<typeof PromptFeature.prompt>[1]
    ) => PromptFeature.prompt(core, prompt);

    beforeEach(() => {
        entry = createTestEntry();

        createEntry = mock().mockResolvedValue(entry);

        core = {
            createEntry
        } as unknown as ZexiTerminalInteractionsCore;

        captureSpy = spyOn(terminalIO.input, "capture")
            .mockResolvedValue("test input");
    });

    afterEach(() => {
        captureSpy.mockRestore();
    });

    describe("entry creation", () => {
        it("should create an entry with the supplied message", async () => {
            await run({ message: "Enter your name:" });

            expect(createEntry).toHaveBeenCalledWith({
                template: "Enter your name:${input}",
                params: { input: "" }
            });
        });

        it("should create an entry with an empty message when omitted", async () => {
            await run();

            expect(createEntry).toHaveBeenCalledWith({
                template: "${input}",
                params: { input: "" }
            });
        });

        it("should preserve an empty message", async () => {
            await run({ message: "" });

            expect(createEntry).toHaveBeenCalledWith({
                template: "${input}",
                params: { input: "" }
            });
        });
    });

    describe("input capture", () => {
        it("should pass the created entry to input capture", async () => {
            await run();

            expect(captureSpy).toHaveBeenCalledWith(
                entry,
                expect.any(Object)
            );
        });

        it("should forward the privacy option", async () => {
            await run({ privacy: "password" });

            expect(captureSpy).toHaveBeenCalledWith(
                entry,
                expect.objectContaining({
                    privacy: "password"
                })
            );
        });

        it("should forward the escape behavior option", async () => {
            await run({ escapeBehavior: "reset" });

            expect(captureSpy).toHaveBeenCalledWith(
                entry,
                expect.objectContaining({
                    escapeBehavior: "reset"
                })
            );
        });

        it("should forward the timeout option", async () => {
            await run({ timeoutAfter: 5000 });

            expect(captureSpy).toHaveBeenCalledWith(
                entry,
                expect.objectContaining({
                    timeoutAfter: 5000
                })
            );
        });

        it("should forward the custom validation callback", async () => {
            const onCustomValidation = mock();

            await run({ onCustomValidation });

            expect(captureSpy).toHaveBeenCalledWith(
                entry,
                expect.objectContaining({
                    onCustomValidation
                })
            );
        });

        it("should forward all capture options together", async () => {
            const onCustomValidation = mock();

            await run({
                privacy: "hidden",
                escapeBehavior: "ignore",
                timeoutAfter: 3000,
                onCustomValidation
            });

            expect(captureSpy).toHaveBeenCalledWith(
                entry,
                expect.objectContaining({
                    privacy: "hidden",
                    escapeBehavior: "ignore",
                    timeoutAfter: 3000,
                    onCustomValidation
                })
            );
        });
    });

    describe("input result", () => {
        it("should return the captured input", async () => {
            captureSpy.mockResolvedValue("hello world");

            expect(run()).resolves.toBe("hello world");
        });

        it("should preserve an empty captured input", async () => {
            captureSpy.mockResolvedValue("");

            expect(run()).resolves.toBe("");
        });

        it("should return null when input capture is cancelled", async () => {
            captureSpy.mockResolvedValue(null);

            expect(run()).resolves.toBeNull();
        });

        it("should preserve the captured input without transformation", async () => {
            const value = "  Some Input  ";

            captureSpy.mockResolvedValue(value);

            expect(run()).resolves.toBe(value);
        });
    });

    describe("entry lifecycle", () => {
        it("should finalize the internally created entry after capture completes", async () => {
            await run();

            expect(entry.finalize).toHaveBeenCalledTimes(1);
        });

        it("should finalize the entry when capture returns null", async () => {
            captureSpy.mockResolvedValue(null);

            await run();

            expect(entry.finalize).toHaveBeenCalledTimes(1);
        });

        it("should not finalize the entry when capture rejects", async () => {
            const error = new Error("Input capture failed");

            captureSpy.mockRejectedValue(error);

            expect(run()).rejects.toBe(error);

            expect(entry.finalize).not.toHaveBeenCalled();
        });
    });

    describe("error handling", () => {
        it("should propagate entry creation errors", async () => {
            const error = new Error("Entry creation failed");

            createEntry.mockRejectedValue(error);

            expect(run()).rejects.toBe(error);

            expect(captureSpy).not.toHaveBeenCalled();
        });

        it("should propagate input capture errors", async () => {
            const error = new Error("Input capture failed");

            captureSpy.mockRejectedValue(error);

            expect(run()).rejects.toBe(error);
        });
    });
});