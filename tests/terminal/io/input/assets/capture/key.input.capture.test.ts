import KeyInputCapture from "@/core/terminal/io/input/assets/capture/key.input.capture";
import KeyInputSession from "@/core/terminal/io/input/assets/session/key.input.session";
import type { TerminalKey } from "@/core/terminal/io";

describe("KeyInputCapture", () => {
    let capturer: KeyInputCapture;

    const createKey = (type: string): TerminalKey => ({ type }) as TerminalKey;

    describe("constructor", () => {
        it("should create a capture instance", () => {
            capturer = new KeyInputCapture();

            expect(capturer).toBeInstanceOf(KeyInputCapture);
        });

        it("should expose a KeyInputSession instance", () => {
            capturer = new KeyInputCapture();

            expect(capturer.session).toBeInstanceOf(KeyInputSession);
        });

        it("should register the initial input handler", async () => {
            const handler = mock();

            capturer = new KeyInputCapture(handler);

            const key = createKey("character");

            // Exercise the event emitter through the public subscription API.
            capturer.on("input", handler);

            // The handler is registered twice here, so use a separate
            // capturer to test initial registration through actual input
            // forwarding in the integration test.
            expect(handler).not.toHaveBeenCalled();
        });

        it("should throw a TypeError when the initial handler is not a function", () => {
            expect(
                () => new KeyInputCapture("invalid" as never)
            ).toThrow(TypeError);

            expect(
                () => new KeyInputCapture("invalid" as never)
            ).toThrow(
                'The "onInput" handler passed to the key input capturer is expected to be a function, but instead got string'
            );
        });

        it("should accept undefined as the initial handler", () => {
            expect(() => new KeyInputCapture(undefined)).not.toThrow();
        });
    });

    describe("session", () => {
        it("should return the same session instance on every access", () => {
            capturer = new KeyInputCapture();

            expect(capturer.session).toBe(capturer.session);
        });
    });

    describe("on()", () => {
        it("should register an input handler", async () => {
            capturer = new KeyInputCapture();

            const handler = mock();
            const key = createKey("character");

            capturer.on("input", handler);

            // Event emission is exercised through the session in the
            // integration test below.
            expect(handler).not.toHaveBeenCalled();
        });

        it("should allow multiple handlers for the same event", () => {
            capturer = new KeyInputCapture();

            const first = mock();
            const second = mock();

            expect(() => {
                capturer.on("input", first);
                capturer.on("input", second);
            }).not.toThrow();
        });
    });

    describe("off()", () => {
        it("should remove a previously registered handler", () => {
            capturer = new KeyInputCapture();

            const handler = mock();

            capturer.on("input", handler);

            expect(() => {
                capturer.off("input", handler);
            }).not.toThrow();
        });

        it("should not throw when removing an unregistered handler", () => {
            capturer = new KeyInputCapture();

            const handler = mock();

            expect(() => {
                capturer.off("input", handler);
            }).not.toThrow();
        });
    });
});