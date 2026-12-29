import { stdinController } from "@/core/terminal/io";
import StdMocks from "../../../../../mocks/std";

const wait = (duration = 10) => new Promise(resolve => setTimeout(resolve, duration));

const waitForStatus = async (
    session: ReturnType<typeof stdinController.createSession>,
    expected: string
) => {
    for (let i = 0; i < 100; i++) {
        if (session.status === expected) return;
        await wait();
    }

    throw new Error(
        `Session did not reach "${expected}". Current status: "${session.status}".`
    );
};

describe("StdinController", () => {
    const sessions: ReturnType<typeof stdinController.createSession>[] = [];

    beforeEach(() => {
        StdMocks.reset();

        const createSession = stdinController.createSession.bind(stdinController);
        spyOn(stdinController, "createSession").mockImplementation(handler => {
            const session = createSession(handler);
            sessions.push(session);
            return session;
        });
    });

    afterEach(async () => {
        try {
            for (const session of sessions.splice(0)) {
                if (session.status === "Pending" || session.status === "Queued" || session.status === "Ready") {
                    session.cancel();
                }
                if (session.status === "Releasing" || session.status === "Ready") {
                    await waitForStatus(session, "Released");
                }
            }
        } finally {
            mock.restore();
        }
    });

    describe("createSession", () => {
        it("should create a pending session without accessing stdin", () => {
            const session = stdinController.createSession(() => { });

            expect(session.status).toBe("Pending");
            expect(StdMocks.stdin.setRawMode).not.toHaveBeenCalled();
            expect(StdMocks.stdin.resume).not.toHaveBeenCalled();
            expect(StdMocks.stdin.pause).not.toHaveBeenCalled();
        });
    });

    describe("start", () => {
        it("should start a session and configure stdin", async () => {
            const session = stdinController.createSession(() => { });

            await session.start();

            expect(session.status).toBe("Ready");
            expect(StdMocks.stdin.setRawMode).toHaveBeenCalledWith(true);
            expect(StdMocks.stdin.resume).toHaveBeenCalledTimes(1);

            session.release();

            await waitForStatus(session, "Released");
        });

        it("should install the shared data listener only once", async () => {
            const first = stdinController.createSession(() => { });

            const callsBeforeFirstStart = StdMocks.stdin.on.mock.calls.length;

            await first.start();

            const callsAfterFirstStart = StdMocks.stdin.on.mock.calls.length;

            first.release();
            await waitForStatus(first, "Released");

            const second = stdinController.createSession(() => { });

            await second.start();

            const callsAfterSecondStart = StdMocks.stdin.on.mock.calls.length;

            // The first start may or may not install the listener,
            // depending on whether another test already installed it.
            expect(callsAfterFirstStart - callsBeforeFirstStart).toBeLessThanOrEqual(1);

            // Starting another session must not install it again.
            expect(callsAfterSecondStart).toBe(callsAfterFirstStart);

            second.release();
            await waitForStatus(second, "Released");
        });

        it("should throw when starting an already scheduled session", async () => {
            const session = stdinController.createSession(() => { });

            const result = session.start();

            expect(() => session.start()).toThrow(
                /Attempting to schedule a session/
            );

            await result;

            session.release();
            await waitForStatus(session, "Released");
        });
    });

    describe("input routing", () => {
        it("should forward input to the active session handler", async () => {
            const handler = mock();
            const session = stdinController.createSession(handler);

            await session.start();

            const input = Buffer.from("Hello");

            StdMocks.stdin.emit("data", input);

            expect(handler).toHaveBeenCalledTimes(1);
            expect(handler).toHaveBeenCalledWith(input);

            session.release();
            await waitForStatus(session, "Released");
        });

        it("should stop forwarding input immediately after release", async () => {
            const handler = mock();
            const session = stdinController.createSession(handler);

            await session.start();

            session.release();

            const input = Buffer.from("Hello");

            StdMocks.stdin.emit("data", input);

            expect(handler).not.toHaveBeenCalled();

            await waitForStatus(session, "Released");
        });

        it("should route input only to the currently active session", async () => {
            const firstHandler = mock();
            const secondHandler = mock();

            const first = stdinController.createSession(firstHandler);
            const second = stdinController.createSession(secondHandler);

            await first.start();

            const firstInput = Buffer.from("First");

            StdMocks.stdin.emit("data", firstInput);

            expect(firstHandler).toHaveBeenCalledTimes(1);
            expect(firstHandler).toHaveBeenCalledWith(firstInput);
            expect(secondHandler).not.toHaveBeenCalled();

            first.release();

            const secondStart = second.start();

            await waitForStatus(first, "Released");
            await secondStart;

            const secondInput = Buffer.from("Second");

            StdMocks.stdin.emit("data", secondInput);

            expect(secondHandler).toHaveBeenCalledTimes(1);
            expect(secondHandler).toHaveBeenCalledWith(secondInput);
            expect(firstHandler).toHaveBeenCalledTimes(1);

            second.release();
            await waitForStatus(second, "Released");
        });
    });

    describe("release", () => {
        it("should throw when releasing a session that is not ready", () => {
            const session = stdinController.createSession(() => { });

            expect(() => session.release()).toThrow(
                /Attempting to release a session/
            );

            session.cancel();

            expect(session.status).toBe("Cancelled");
        });

        it("should pause stdin and restore cooked mode", async () => {
            const session = stdinController.createSession(() => { });

            await session.start();

            session.release();

            await waitForStatus(session, "Released");

            expect(StdMocks.stdin.pause).toHaveBeenCalledTimes(1);
            expect(StdMocks.stdin.setRawMode).toHaveBeenCalledWith(false);
        });
    });

    describe("cancel", () => {
        it("should cancel a pending session without accessing stdin", () => {
            const session = stdinController.createSession(() => { });

            session.cancel();

            expect(session.status).toBe("Cancelled");
            expect(StdMocks.stdin.resume).not.toHaveBeenCalled();
            expect(StdMocks.stdin.setRawMode).not.toHaveBeenCalled();
        });

        it("should throw when starting a pending session that was cancelled", () => {
            const session = stdinController.createSession(() => { });

            session.cancel();

            expect(session.status).toBe("Cancelled");

            expect(() => session.start()).toThrow(
                /Attempting to schedule a session/
            );
        });

        it("should cancel a queued session without acquiring stdin", async () => {
            const first = stdinController.createSession(() => { });
            const second = stdinController.createSession(() => { });
            const third = stdinController.createSession(() => { });

            await first.start();

            const secondStart = second.start();

            expect(second.status).toBe("Queued");

            second.cancel();

            // A queued cancellation settles the start promise immediately.
            await secondStart;

            expect(second.status).toBe("Cancelled");

            // Queue a third session to verify that the cancelled second
            // session is skipped before the queue proceeds.
            const thirdStart = third.start();

            first.release();

            await waitForStatus(first, "Released");
            await thirdStart;

            expect(second.status).toBe("Cancelled");
            expect(third.status).toBe("Ready");

            // Only the first and third sessions should have acquired stdin.
            expect(StdMocks.stdin.resume).toHaveBeenCalledTimes(2);

            third.release();

            await waitForStatus(third, "Released");
        });

        it("should release an active session when cancelled", async () => {
            const session = stdinController.createSession(() => { });

            await session.start();

            session.cancel();

            await waitForStatus(session, "Released");

            expect(StdMocks.stdin.pause).toHaveBeenCalledTimes(1);
            expect(StdMocks.stdin.setRawMode).toHaveBeenCalledWith(false);
        });

        it("should stop forwarding input after an active session is cancelled", async () => {
            const handler = mock();
            const session = stdinController.createSession(handler);

            await session.start();

            session.cancel();

            const input = Buffer.from("Hello");

            StdMocks.stdin.emit("data", input);

            expect(handler).not.toHaveBeenCalled();

            await waitForStatus(session, "Released");
        });
    });
});