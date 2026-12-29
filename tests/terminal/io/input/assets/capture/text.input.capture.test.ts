import TextInputCapture from "@/core/terminal/io/input/assets/capture/text.input.capture";
import KeyInputCapture from "@/core/terminal/io/input/assets/capture/key.input.capture";
import KeyInputSession from "@/core/terminal/io/input/assets/session/key.input.session";
import type { StdinKeyInputConsumerHandler } from "@/core/terminal/io/input/assets/session/types";
import type TerminalCell from "@/core/terminal/screen/tom/cells/terminal.cell";

describe("TextInputCapture", () => {
    let input: StdinKeyInputConsumerHandler;
    let update: ReturnType<typeof mock>;
    let cell: TerminalCell;
    let release: ReturnType<typeof spyOn>;

    beforeEach(() => {
        update = mock();
        cell = { updateParams: update } as unknown as TerminalCell;
        spyOn(KeyInputCapture.prototype, "on").mockImplementation((_event, handler) => {
            input = handler;
        });
        spyOn(KeyInputSession.prototype, "acquire").mockResolvedValue({ acquired: true });
        release = spyOn(KeyInputSession.prototype, "release").mockImplementation(() => { });
    });

    afterEach(() => mock.restore());

    async function type(text: string) {
        for (const value of text) input({ type: "character", value }, () => { });
    }

    async function enter() {
        input({ type: "enter" }, () => { });
    }

    it("submits visible text and releases the session", async () => {
        const result = TextInputCapture.capture(cell);
        await type("Hello world");
        expect(update).toHaveBeenLastCalledWith({ input: "Hello world" });
        await enter();
        expect(result).resolves.toBe("Hello world");
        expect(release).toHaveBeenCalledTimes(1);
    });

    it("accepts an empty submission", async () => {
        const result = TextInputCapture.capture(cell);
        await enter();
        expect(result).resolves.toBe("");
    });

    it("handles backspace", async () => {
        const result = TextInputCapture.capture(cell);
        await type("Hello");
        input({ type: "backspace" }, () => { });
        expect(update).toHaveBeenLastCalledWith({ input: "Hell" });
        await enter();
        expect(result).resolves.toBe("Hell");
    });

    it("masks passwords and preserves the submitted value", async () => {
        const result = TextInputCapture.capture(cell, { privacy: "password" });
        await type("secret");
        expect(update).toHaveBeenLastCalledWith({ input: "******" });
        await enter();
        expect(result).resolves.toBe("secret");
    });

    it("hides input without changing the submitted value", async () => {
        const result = TextInputCapture.capture(cell, { privacy: "hidden" });
        await type("secret");
        expect(update).not.toHaveBeenCalled();
        await enter();
        expect(result).resolves.toBe("secret");
    });

    it("cancels on Ctrl+C", async () => {
        const result = TextInputCapture.capture(cell);

        input({ type: "ctrl", value: "c" }, () => { });

        expect(result).resolves.toBeNull();
        expect(release).toHaveBeenCalledTimes(1);
    });

    it.each(["cancel", "reset", "ignore"] as const)("handles Escape with %s behavior", async behavior => {
        const result = TextInputCapture.capture(cell, { escapeBehavior: behavior });
        await type("Hello");

        input({ type: "escape" }, () => { });

        if (behavior === "cancel") {
            expect(result).resolves.toBeNull();
        } else {
            await type("World");
            await enter();
            expect(result).resolves.toBe(behavior === "reset" ? "World" : "HelloWorld");
        }
    });

    it("awaits asynchronous validation", async () => {
        const validate = mock(async (_value: string, _reject: (message: string) => void) => {
            await Promise.resolve();
        });

        const result = TextInputCapture.capture(cell, { onCustomValidation: validate });

        await type("Hello");
        await enter();

        expect(result).resolves.toBe("Hello");
        expect(validate).toHaveBeenCalledWith("Hello", expect.any(Function));
    });

    it("rejects invalid options", () => {
        expect(() => TextInputCapture.capture(cell, { privacy: "invalid" as never })).toThrow(TypeError);
        expect(() => TextInputCapture.capture(cell, { escapeBehavior: "invalid" as never })).toThrow(TypeError);
        expect(() => TextInputCapture.capture(cell, { timeoutAfter: 999 })).toThrow(RangeError);
    });
});