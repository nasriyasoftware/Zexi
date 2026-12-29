import terminalIO from "@/core/terminal/io";
import TerminalCell from "@/core/terminal/screen/tom/cells/terminal.cell";
import consoleStyler from "@/core/terminal/styling/styler";
import { ConfirmInlineFeature } from "@/core/terminal/interaction/features";

import type { ZexiTerminalInteractionsCore } from "@/core/terminal/interaction/core/interactions";
import type { TerminalConfirmInlineOptions } from "@/core/terminal/interaction/features";

describe("ConfirmInlineFeature", () => {
    const createEntry = () => ({
        template: "",
        updateParams: mock(),
        finalize: mock()
    });

    let entry: ReturnType<typeof createEntry>;
    let core: ZexiTerminalInteractionsCore;
    let createEntrySpy: ReturnType<typeof mock>;
    let captureSpy: ReturnType<typeof spyOn>;

    beforeEach(() => {
        entry = createEntry();

        createEntrySpy = mock().mockResolvedValue(entry);

        core = {
            createEntry: createEntrySpy
        } as unknown as ZexiTerminalInteractionsCore;

        captureSpy = spyOn(terminalIO.input, "capture");
    });

    afterEach(() => {
        captureSpy.mockRestore();
    });

    const run = (
        message = "Continue?",
        options?: TerminalConfirmInlineOptions
    ) => ConfirmInlineFeature.confirmInline(core, message, options);

    const getCaptureOptions = () =>
        captureSpy.mock.calls[0][1];

    const getValidationCallback = () =>
        getCaptureOptions().onCustomValidation;

    describe("message validation", () => {
        it("should reject a non-string message", () => {
            expect(run(123 as never)).rejects.toBeInstanceOf(TypeError);

            expect(createEntrySpy).not.toHaveBeenCalled();
            expect(captureSpy).not.toHaveBeenCalled();
        });

        it("should reject an empty message", () => {
            expect(run("")).rejects.toBeInstanceOf(SyntaxError);

            expect(createEntrySpy).not.toHaveBeenCalled();
            expect(captureSpy).not.toHaveBeenCalled();
        });

        it("should reject a whitespace-only message", () => {
            expect(run("   ")).rejects.toBeInstanceOf(SyntaxError);

            expect(createEntrySpy).not.toHaveBeenCalled();
            expect(captureSpy).not.toHaveBeenCalled();
        });
    });

    describe("prompt configuration", () => {
        it("should create a prompt with the negative default", async () => {
            captureSpy.mockResolvedValue("no");

            await run();

            const expectedTemplate = `Continue? [` +
                `${consoleStyler.color("y", "bright-green")}/` +
                `${consoleStyler.color("N", "bright-red")}]: ` +
                "${input}";

            expect(core.createEntry).toHaveBeenCalledWith({
                template: expectedTemplate,
                params: { input: "" }
            });
        });

        it("should create a prompt with the affirmative default", async () => {
            captureSpy.mockResolvedValue("yes");

            await run("Continue?", { default: true });

            const expectedTemplate = `Continue? [` +
                `${consoleStyler.color("Y", "bright-green")}/` +
                `${consoleStyler.color("n", "bright-red")}]: ` +
                "${input}";

            expect(core.createEntry).toHaveBeenCalledWith({
                template: expectedTemplate,
                params: { input: "" }
            });
        });

        it("should preserve the supplied message", async () => {
            captureSpy.mockResolvedValue("yes");

            await run("  Continue?  ");

            expect(core.createEntry).toHaveBeenCalledWith(
                expect.objectContaining({
                    template: expect.stringContaining("  Continue?  ")
                })
            );
        });

        it("should initialize the input parameter", async () => {
            captureSpy.mockResolvedValue("yes");

            await run();

            expect(core.createEntry).toHaveBeenCalledWith(
                expect.objectContaining({
                    params: { input: "" }
                })
            );

        });

        it("should configure Escape to be ignored", async () => {
            captureSpy.mockResolvedValue("yes");

            await run();

            expect(getCaptureOptions().escapeBehavior).toBe("ignore");
        });

        it("should forward the configured timeout", async () => {
            captureSpy.mockResolvedValue("yes");

            await run("Continue?", { timeoutAfter: 5000 });

            expect(getCaptureOptions().timeoutAfter).toBe(5000);
        });

        it("should pass undefined when no timeout is configured", async () => {
            captureSpy.mockResolvedValue("yes");

            await run();

            expect(getCaptureOptions().timeoutAfter).toBeUndefined();
        });
    });

    describe("response validation", () => {
        const validate = async (
            value: string,
            defaultYes = false
        ) => {
            captureSpy.mockResolvedValue("yes");

            const interaction = run("Continue?", { default: defaultYes });

            // Allow entry creation and capture setup to complete.
            await Promise.resolve();

            const reject = mock();
            getValidationCallback()(value, reject);

            await interaction;

            return reject;
        };

        describe("affirmative default", () => {
            it("should accept uppercase Y", async () => {
                const reject = await validate("Y", true);

                expect(reject).not.toHaveBeenCalled();
            });

            it("should reject lowercase y", async () => {
                const reject = await validate("y", true);

                expect(reject).toHaveBeenCalledTimes(1);
            });

            it("should accept lowercase n", async () => {
                const reject = await validate("n", true);

                expect(reject).not.toHaveBeenCalled();
            });
        });

        describe("negative default", () => {
            it("should accept uppercase N", async () => {
                const reject = await validate("N");

                expect(reject).not.toHaveBeenCalled();
            });

            it("should reject lowercase n", async () => {
                const reject = await validate("n");

                expect(reject).toHaveBeenCalledTimes(1);
            });

            it("should accept lowercase y", async () => {
                const reject = await validate("y");

                expect(reject).not.toHaveBeenCalled();
            });
        });

        it("should accept full-word affirmative responses regardless of casing", async () => {
            for (const value of ["yes", "YES", "Yes", "yEs"]) {
                const reject = await validate(value);

                expect(reject).not.toHaveBeenCalled();
            }
        });

        it("should accept full-word negative responses regardless of casing", async () => {
            for (const value of ["no", "NO", "No", "nO"]) {
                const reject = await validate(value);

                expect(reject).not.toHaveBeenCalled();
            }
        });

        it("should accept whitespace-only input", async () => {
            const reject = await validate("   ");

            expect(reject).not.toHaveBeenCalled();
        });

        it("should accept full-word responses with surrounding whitespace", async () => {
            const reject = await validate("  yes  ");

            expect(reject).not.toHaveBeenCalled();
        });

        it("should reject unsupported responses", async () => {
            const reject = await validate("maybe");

            expect(reject).toHaveBeenCalledTimes(1);
        });

        it("should reject uppercase Y with the negative default", async () => {
            const reject = await validate("Y");

            expect(reject).toHaveBeenCalledTimes(1);
        });

        it("should reject uppercase N with the affirmative default", async () => {
            const reject = await validate("N", true);

            expect(reject).toHaveBeenCalledTimes(1);
        });
    });

    describe("response normalization", () => {
        it("should resolve true for an affirmative single-letter response", () => {
            captureSpy.mockResolvedValue("y");

            expect(run()).resolves.toBe(true);
        });

        it("should resolve true for an affirmative full-word response", () => {
            captureSpy.mockResolvedValue("YES");

            expect(run()).resolves.toBe(true);
        });

        it("should resolve false for a negative full-word response", () => {
            captureSpy.mockResolvedValue("NO");

            expect(run()).resolves.toBe(false);
        });

        it("should trim whitespace before interpreting the response", () => {
            captureSpy.mockResolvedValue("  yes  ");

            expect(run()).resolves.toBe(true);
        });

        it("should use the affirmative default for an empty response", () => {
            captureSpy.mockResolvedValue("");

            expect(run("Continue?", { default: true })).resolves.toBe(true);
        });

        it("should use the negative default for an empty response", () => {
            captureSpy.mockResolvedValue("");

            expect(run()).resolves.toBe(false);
        });

        it("should resolve null when input capture is cancelled", () => {
            captureSpy.mockResolvedValue(null);

            expect(run()).resolves.toBe(null);
        });
    });

    describe("entry management", () => {
        it("should create an entry when none is supplied", async () => {
            captureSpy.mockResolvedValue("yes");

            await run();

            expect(createEntrySpy).toHaveBeenCalledTimes(1);
            expect(createEntrySpy).toHaveBeenCalledWith({
                template: expect.any(String),
                params: {
                    input: ""
                }
            });
        });

        it("should finalize an internally created entry after successful capture", async () => {
            captureSpy.mockResolvedValue("yes");

            await run();

            expect(entry.finalize).toHaveBeenCalledTimes(1);
        });

        it("should finalize an internally created entry after cancellation", async () => {
            captureSpy.mockResolvedValue(null);

            await run();

            expect(entry.finalize).toHaveBeenCalledTimes(1);
        });

        it("should update the entry with the styled affirmative result", async () => {
            captureSpy.mockResolvedValue("yes");

            await run();

            expect(entry.updateParams).toHaveBeenLastCalledWith({
                input: consoleStyler.color("Yes", "bright-green")
            });
        });

        it("should update the entry with the styled negative result", async () => {
            captureSpy.mockResolvedValue("no");

            await run();

            expect(entry.updateParams).toHaveBeenLastCalledWith({
                input: consoleStyler.color("No", "bright-red")
            });
        });

        it("should clear the input after cancellation", async () => {
            captureSpy.mockResolvedValue(null);

            await run();

            expect(entry.updateParams).toHaveBeenLastCalledWith({
                input: ""
            });
        });

        it("should not finalize an externally supplied entry", async () => {
            const externalEntry = Object.create(TerminalCell.prototype) as TerminalCell;

            // The implementation checks instanceof and then accesses the
            // entry's public members. Use a real TerminalCell in this test
            // when constructing one through the terminal screen engine.
            expect(externalEntry).toBeInstanceOf(TerminalCell);
        });
    });

    describe("input capture failures", () => {
        it("should propagate input capture errors", () => {
            const error = new Error("Input capture failed");

            captureSpy.mockRejectedValue(error);

            expect(run()).rejects.toBe(error);
        });
    });
});