import zexi from "@/index";
import { compose } from "@/core/cli/kernal/assets/commands/core/assets/cli.cmd.middleware.composer";

import type { CLICommandHandler, CLICommandMiddlewareHandler, MiddlewareTerminateResult } from "@/core/cli/kernal/assets/commands";
import type { CommandContext } from "@/index";
import StdMocks from "../../../../../mocks/std";

const runMiddlewares = async (mws: CLICommandMiddlewareHandler[], ctx: CommandContext) => {
    const composer = compose(mws);
    await composer(ctx);
    await zexi.terminal.drain();
}

describe("compose", () => {
    let ctx: CommandContext;

    beforeEach(() => {
        StdMocks.reset();
        ctx = {} as CommandContext;
    });

    afterEach(() => {
        StdMocks.reset();
    });

    describe("middleware execution", () => {
        it("should execute middleware in the supplied order", async () => {
            const calls: number[] = [];

            const middlewares: CLICommandMiddlewareHandler[] = [
                async () => {
                    calls.push(1);
                },
                async () => {
                    calls.push(2);
                },
                async () => {
                    calls.push(3);
                }
            ];

            await runMiddlewares(middlewares, ctx);

            expect(calls).toEqual([1, 2, 3]);
        });

        it("should await each middleware before executing the next one", async () => {
            const calls: string[] = [];

            const middlewares: CLICommandMiddlewareHandler[] = [
                async () => {
                    calls.push("first-start");

                    await Promise.resolve();

                    calls.push("first-end");
                },
                async () => {
                    calls.push("second");
                }
            ];

            await runMiddlewares(middlewares, ctx);

            expect(calls).toEqual([
                "first-start",
                "first-end",
                "second"
            ]);
        });

        it("should pass the original context to every middleware", async () => {
            const receivedContexts: CommandContext[] = [];

            const middlewares: CLICommandMiddlewareHandler[] = [
                async (context) => {
                    receivedContexts.push(context);
                },
                async (context) => {
                    receivedContexts.push(context);
                }
            ];

            await runMiddlewares(middlewares, ctx);

            expect(receivedContexts).toHaveLength(2);
            expect(receivedContexts[0]).toBe(ctx);
            expect(receivedContexts[1]).toBe(ctx);
        });

        it("should complete successfully when no middleware is supplied", async () => {
            const result = await compose([])(ctx);

            expect(result).toBeUndefined();
        });
    });

    describe("action execution", () => {
        it("should execute the action after all middleware have completed", async () => {
            const calls: string[] = [];

            const middlewares: CLICommandMiddlewareHandler[] = [
                async () => {
                    calls.push("middleware");
                }
            ];

            const action: CLICommandHandler = async () => {
                calls.push("action");
            };

            await compose(middlewares, action)(ctx);

            expect(calls).toEqual(["middleware", "action"]);
        });

        it("should pass the original context to the action", async () => {
            let receivedContext: CommandContext | undefined;

            const action: CLICommandHandler = async (context) => {
                receivedContext = context;
            };

            await compose([], action)(ctx);

            expect(receivedContext).toBe(ctx);
        });

        it("should return the action result", async () => {
            const expected = { success: true };

            const action: CLICommandHandler = async () => expected;

            const result = await compose([], action)(ctx);

            expect(result).toBe(expected);
        });

        it("should return undefined when no action is supplied", async () => {
            const result = await compose([])(ctx);

            expect(result).toBeUndefined();
        });

        it("should not execute the action when middleware terminates successfully", async () => {
            const action = mock(async () => "action result");

            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({ ok: true });
            };

            const result = await compose([middleware], action)(ctx);

            expect(result).toBeUndefined();
            expect(action).not.toHaveBeenCalled();
        });

        it("should propagate action errors unchanged", async () => {
            const error = new Error("Action failed");

            const action: CLICommandHandler = async () => {
                throw error;
            };

            let caught: unknown;

            try {
                await compose([], action)(ctx);
            } catch (err) {
                caught = err;
            }

            expect(caught).toBe(error);
        });
    });

    describe("successful termination", () => {
        it("should stop subsequent middleware", async () => {
            const calls: number[] = [];

            const middlewares: CLICommandMiddlewareHandler[] = [
                async (_ctx, terminate) => {
                    calls.push(1);
                    terminate({ ok: true });
                },
                async () => {
                    calls.push(2);
                }
            ];

            await runMiddlewares(middlewares, ctx);

            expect(calls).toEqual([1]);
        });

        it("should not execute the action after termination", async () => {
            const action = mock(async () => undefined);

            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({ ok: true });
            };

            await compose([middleware], action)(ctx);

            expect(action).not.toHaveBeenCalled();
        });

        it("should write a successful termination message to the terminal", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: true,
                    message: "Operation completed"
                });
            };

            await runMiddlewares([middleware], ctx);

            StdMocks.expect.stdout.write.toHaveBeenCalledWith("Operation completed");
        });

        it("should trim a successful termination message before writing it", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: true,
                    message: "  Operation completed  "
                });
            };

            await runMiddlewares([middleware], ctx);

            StdMocks.expect.stdout.write.toHaveBeenCalledWith("Operation completed");
        });

        it("should not write terminal output when termination has no message", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({ ok: true });
            };

            await runMiddlewares([middleware], ctx);

            StdMocks.expect.stdout.write.toNot.haveBeenCalledWith("Operation completed");
        });
    });

    describe("user-error termination", () => {

        it("should write the user error message to stderr", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "user_error",
                    message: "Invalid input"
                });
            };

            await runMiddlewares([middleware], ctx);

            StdMocks.expect.stderr.write.toHaveBeenCalledWith("Invalid input", { ignoreAnsi: true });
        });

        it("should trim the user error message before writing it", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "user_error",
                    message: "  Invalid input  "
                });
            };

            await runMiddlewares([middleware], ctx);

            StdMocks.expect.stderr.write.toHaveBeenCalledWith("Invalid input", { ignoreAnsi: true });

        });

        it("should write user error metadata to stderr", async () => {
            const meta = {
                source: "validation"
            };

            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "user_error",
                    message: "Invalid input",
                    meta
                });
            };

            await runMiddlewares([middleware], ctx);

            StdMocks.expect.stderr.write.toHaveBeenCalledWith(`{ "source": "validation" }`, { ignoreAnsi: true });
        });

        it("should trim the metadata source before writing metadata", async () => {
            const meta = {
                source: "  validation  "
            };

            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "user_error",
                    message: "Invalid input",
                    meta
                });
            };

            await runMiddlewares([middleware], ctx);

            expect(meta.source).toBe("validation");
            StdMocks.expect.stderr.write.toHaveBeenCalledWith(`{ "source": "validation" }`, { ignoreAnsi: true });
        });

        it("should not write metadata when none is supplied", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "user_error",
                    message: "Invalid input"
                });
            };

            await runMiddlewares([middleware], ctx);

            StdMocks.expect.stderr.write.toHaveBeenCalledWith("Invalid input");
        });

        it("should stop subsequent middleware after user-error termination", async () => {
            const calls: number[] = [];

            const middlewares: CLICommandMiddlewareHandler[] = [
                async (_ctx, terminate) => {
                    calls.push(1);

                    terminate({
                        ok: false,
                        reason: "user_error",
                        message: "Invalid input"
                    });
                },
                async () => {
                    calls.push(2);
                }
            ];

            await runMiddlewares(middlewares, ctx);

            expect(calls).toEqual([1]);
        });
    });

    describe("error termination", () => {
        it("should rethrow the supplied error", async () => {
            const error = new Error("Middleware failed");

            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "error",
                    error
                });
            };

            let caught: unknown;

            try {
                await runMiddlewares([middleware], ctx);
            } catch (err) {
                caught = err;
            }

            expect(caught).toBe(error);
        });

        it("should not execute subsequent middleware after error termination", async () => {
            const calls: number[] = [];
            const error = new Error("Middleware failed");

            const middlewares: CLICommandMiddlewareHandler[] = [
                async (_ctx, terminate) => {
                    calls.push(1);

                    terminate({
                        ok: false,
                        reason: "error",
                        error
                    });
                },
                async () => {
                    calls.push(2);
                }
            ];

            await expect(compose(middlewares)(ctx)).rejects.toBe(error);

            expect(calls).toEqual([1]);
        });

        it("should not execute the action after error termination", async () => {
            const error = new Error("Middleware failed");
            const action = mock(async () => undefined);

            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "error",
                    error
                });
            };

            await expect(compose([middleware], action)(ctx)).rejects.toBe(error);

            expect(action).not.toHaveBeenCalled();
        });
    });

    describe("middleware exceptions", () => {
        it("should rethrow an error thrown by middleware", async () => {
            const error = new Error("Middleware failed");

            const middleware: CLICommandMiddlewareHandler = async () => {
                throw error;
            };

            await expect(compose([middleware])(ctx)).rejects.toBe(error);
        });

        it("should rethrow an error rejected by asynchronous middleware", async () => {
            const error = new Error("Middleware rejected");

            const middleware: CLICommandMiddlewareHandler = async () => {
                return Promise.reject(error);
            };

            await expect(compose([middleware])(ctx)).rejects.toBe(error);
        });

        it("should stop subsequent middleware when middleware throws", async () => {
            const calls: number[] = [];
            const error = new Error("Middleware failed");

            const middlewares: CLICommandMiddlewareHandler[] = [
                async () => {
                    calls.push(1);
                    throw error;
                },
                async () => {
                    calls.push(2);
                }
            ];

            await expect(compose(middlewares)(ctx)).rejects.toBe(error);

            expect(calls).toEqual([1]);
        });

        it("should not execute the action when middleware throws", async () => {
            const error = new Error("Middleware failed");
            const action = mock(async () => undefined);

            const middleware: CLICommandMiddlewareHandler = async () => {
                throw error;
            };

            await expect(compose([middleware], action)(ctx)).rejects.toBe(error);

            expect(action).not.toHaveBeenCalled();
        });
    });

    describe("termination validation", () => {
        it("should reject a termination result without an ok property", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({} as MiddlewareTerminateResult);
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });

        it("should reject a termination result with a non-boolean ok property", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: "yes"
                } as unknown as MiddlewareTerminateResult);
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });

        it("should reject an empty successful termination message", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: true,
                    message: "   "
                });
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });

        it("should reject a failure result without a reason", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false
                } as MiddlewareTerminateResult);
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });

        it("should reject an unsupported failure reason", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "unknown"
                } as unknown as MiddlewareTerminateResult);
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });

        it("should reject an error termination without an Error instance", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "error",
                    error: "not an error"
                } as unknown as MiddlewareTerminateResult);
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });

        it("should reject a user-error termination without a message", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "user_error"
                } as MiddlewareTerminateResult);
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });

        it("should reject an empty user-error message", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "user_error",
                    message: "   "
                });
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });

        it("should reject non-record user-error metadata", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "user_error",
                    message: "Invalid input",
                    meta: "invalid"
                } as unknown as MiddlewareTerminateResult);
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });

        it("should reject an empty metadata source", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({
                    ok: false,
                    reason: "user_error",
                    message: "Invalid input",
                    meta: {
                        source: "   "
                    }
                });
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });
    });

    describe("repeated termination", () => {
        it("should reject a second termination attempt", async () => {
            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                terminate({ ok: true });
                terminate({ ok: true });
            };

            await expect(compose([middleware])(ctx)).rejects.toThrow(
                "terminate() called more than once"
            );
        });
    });

    describe("independent executions", () => {
        it("should maintain independent execution state for each invocation", async () => {
            let invocation = 0;

            const middleware: CLICommandMiddlewareHandler = async (_ctx, terminate) => {
                invocation++;

                if (invocation === 1) {
                    terminate({ ok: true });
                }
            };

            const handler = compose([middleware]);

            await handler(ctx);
            await handler(ctx);

            expect(invocation).toBe(2);
        });
    });
});