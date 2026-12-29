import QueryDispatcher from "@/core/terminal/io/input/query/assets/dispatcher";
import terminalInput from "@/core/terminal/io/input/input.io";
import terminalIO from "@/core/terminal/io";

class TestDispatcher extends QueryDispatcher<string> { }

function sessionDouble() {
    let receive!: (data: Buffer) => void;
    const session = {
        status: "Pending",
        start: mock(async () => { session.status = "Ready"; }),
        release: mock(() => { session.status = "Released"; }),
        cancel: mock(() => { session.status = "Cancelled"; })
    };
    const create = spyOn(terminalInput, "createSession").mockImplementation(handler => {
        receive = handler;
        return session as unknown as ReturnType<typeof terminalInput.createSession>;
    });
    const write = spyOn(terminalIO.output, "write").mockReturnValue(true);
    return { session, create, write, send: (text: string) => receive(Buffer.from(text)) };
}

afterEach(() => mock.restore());

describe("QueryDispatcher", () => {
    it("writes once after acquisition and shares an active request", async () => {
        const { create, write, session, send } = sessionDouble();
        const dispatcher = new TestDispatcher({
            query: "query",
            description: "read value",
            handler: (data, resolve) => resolve(data.toString())
        });
        const first = dispatcher.dispatch();
        expect(dispatcher.dispatch()).toBe(first);
        await Promise.resolve();
        expect(create).toHaveBeenCalledTimes(1);
        expect(write).toHaveBeenCalledTimes(1);
        expect(write).toHaveBeenCalledWith("query");
        send("answer");
        await expect(first).resolves.toBe("answer");
        expect(session.release).toHaveBeenCalledTimes(1);
    });

    it("allows a handler to accumulate chunks and reuse the dispatcher", async () => {
        const { send, write, session } = sessionDouble();
        let buffer = "";
        const dispatcher = new TestDispatcher({
            query: new Uint8Array([1, 2]),
            description: "read value",
            handler: (data, resolve) => {
                buffer += data.toString();
                if (buffer.endsWith("!")) {
                    const value = buffer.slice(0, -1);
                    buffer = "";
                    resolve(value);
                }
            }
        });
        const first = dispatcher.dispatch();
        await Promise.resolve();
        send("ab");
        send("c!");
        await expect(first).resolves.toBe("abc");
        // The fake session is reused by the double.
        const second = dispatcher.dispatch();
        await Promise.resolve();
        send("next!");
        await expect(second).resolves.toBe("next");
        expect(write).toHaveBeenCalledTimes(2);
        expect(session.release).toHaveBeenCalledTimes(2);
    });

    it("rejects parser errors and releases the session", async () => {
        const { send, session } = sessionDouble();
        const error = new Error("bad response");
        const result = new TestDispatcher({
            query: "q", description: "read", handler: () => { throw error; }
        }).dispatch();
        await Promise.resolve();
        send("bad");
        await expect(result).rejects.toBe(error);
        expect(session.release).toHaveBeenCalledTimes(1);
    });

    it("rejects write failures and releases the session", async () => {
        const { write, session } = sessionDouble();
        const error = new Error("write failed");
        write.mockImplementation(() => { throw error; });
        const result = new TestDispatcher({
            query: "q", description: "read", handler: () => { }
        }).dispatch();
        await expect(result).rejects.toBe(error);
        expect(session.release).toHaveBeenCalledTimes(1);
    });

    it("rejects a start failure without writing", async () => {
        const { session, write } = sessionDouble();
        const error = new Error("start failed");
        session.start.mockRejectedValue(error);
        const result = new TestDispatcher({
            query: "q", description: "read", handler: () => { }
        }).dispatch();
        await expect(result).rejects.toBeInstanceOf(AggregateError);
        expect(write).not.toHaveBeenCalled();
        expect(session.cancel).toHaveBeenCalledTimes(1);
    });

    it("rejects if the session is not ready after start", async () => {
        const { session, write } = sessionDouble();
        session.start.mockImplementation(async () => { session.status = "Cancelled"; });
        const result = new TestDispatcher({
            query: "q", description: "read", handler: () => { }
        }).dispatch();
        await expect(result).rejects.toThrow("Cancelled");
        expect(write).not.toHaveBeenCalled();
        expect(session.cancel).toHaveBeenCalledTimes(1);
    });

    it("times out and releases the session", async () => {
        const { session } = sessionDouble();
        const result = new TestDispatcher({
            query: "q", description: "read value", timeout: 10, handler: () => { }
        }).dispatch();
        // Keep the event loop alive while the dispatcher's timer is unref'ed.
        await Promise.all([
            expect(result).rejects.toThrow("Unable to read value"),
            Bun.sleep(30)
        ]);
        expect(session.release).toHaveBeenCalledTimes(1);
    });

    it("preserves both errors when request and cleanup fail", async () => {
        const { session, send } = sessionDouble();
        const requestError = new Error("parse");
        const cleanupError = new Error("release");
        session.release.mockImplementation(() => { throw cleanupError; });
        const result = new TestDispatcher({
            query: "q", description: "read", handler: () => { throw requestError; }
        }).dispatch();
        await Promise.resolve();
        send("bad");
        const error = await result.catch(reason => reason);
        expect(error).toBeInstanceOf(AggregateError);
        expect(error.errors).toEqual([requestError, cleanupError]);
    });

    it("rejects invalid timeout values", () => {
        const config = { query: "q", description: "read", handler: () => { } };
        for (const timeout of [NaN, 1.5, "10" as never]) {
            expect(() => new TestDispatcher({ ...config, timeout })).toThrow(TypeError);
        }
        for (const timeout of [-1, 2_147_483_648]) {
            expect(() => new TestDispatcher({ ...config, timeout })).toThrow(RangeError);
        }
        expect(() => new TestDispatcher({ ...config, timeout: 0 })).not.toThrow();
    });
});
