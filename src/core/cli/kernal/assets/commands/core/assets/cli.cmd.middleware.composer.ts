import atomix from "@nasriya/atomix";
import zexiTerminal from "../../../../../../terminal/zexi.terminal";
import type { CommandContext } from "../../../runner/context/cmd.context";
import type { CLICommandHandler, CLICommandMiddlewareHandler, MiddlewareTerminateFunction, MiddlewareTerminateResult } from "../types";

const hasOwnProp = atomix.dataTypes.record.hasOwnProperty;

/**
 * Command Handler Composer
 * ------------------------
 *
 * Composes a command's middleware chain and optional action handler into a
 * single asynchronous execution function.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * `compose` is an internal execution utility used by {@link CLICommand} to
 * construct the executable pipeline for a command.
 *
 * It combines two handler categories:
 *
 * - **Middleware** — preprocessing, validation, and other operations that
 *   must complete before the command's action is executed.
 *
 * - **Action** — the final executable handler, invoked only after every
 *   middleware has completed successfully without terminating the pipeline.
 *
 * The returned function is responsible for running the middleware chain,
 * handling termination requests, and invoking the action when appropriate.
 *
 * ---------------------------------------------------------------------
 * 🔷 EXECUTION MODEL
 * ---------------------------------------------------------------------
 *
 * The composed handler executes the following pipeline:
 *
 * 1. Initialize the pipeline's execution state.
 *
 * 2. Execute middleware sequentially, in the order supplied through
 *    {@link middlewares}.
 *
 * 3. Await each middleware before proceeding to the next one. Middleware
 *    execution stops when either all middleware functions have completed
 *    or `terminate` ({@link MiddlewareTerminateFunction}) has been called.
 *
 * 4. If the pipeline was terminated, process its termination result and
 *    return without invoking the action.
 *
 * 5. If the pipeline completed without termination, invoke the optional
 *    {@link action} with the original command context and return its result.
 *
 * Middleware functions are never executed concurrently.
 *
 * The action is invoked at most once and is never executed after middleware
 * termination.
 *
 * ---------------------------------------------------------------------
 * 🔷 TERMINATION MODEL
 * ---------------------------------------------------------------------
 *
 * Middleware receives a {@link MiddlewareTerminateFunction} as its second
 * argument. Calling this function terminates the entire middleware pipeline
 * and supplies the result that determines how execution concludes.
 *
 * Termination is immediate with respect to pipeline progression: no
 * subsequent middleware is executed, and the action is skipped.
 *
 * The termination result must be an object literal containing an `ok`
 * property whose value is a boolean.
 *
 * Two termination categories are supported:
 *
 * - **Success** — `{ ok: true, message?: string }`
 *
 *   Ends the pipeline successfully. When a non-empty `message` is supplied,
 *   it is trimmed and written to the terminal through
 *   {@link zexiTerminal.debug}.
 *
 * - **Failure** — `{ ok: false, reason: 'error' | 'user_error', ... }`
 *
 *   Ends the pipeline unsuccessfully. The `reason` determines how the
 *   failure is handled:
 *
 *   - `'error'` — requires an `error` property containing an {@link Error}
 *     instance. The error is rethrown after middleware processing stops,
 *     allowing the caller to handle it through the normal error pipeline.
 *
 *   - `'user_error'` — requires a non-empty `message` property. The message
 *     is written to the terminal through {@link zexiTerminal.error}.
 *     An optional `meta` object is also written through
 *     {@link zexiTerminal.debug}.
 *
 * Calling `terminate` ({@link MiddlewareTerminateFunction}) more than once throws an error. This includes
 * attempts made after the pipeline has already been terminated.
 *
 * ---------------------------------------------------------------------
 * 🔷 TERMINATION RESULT VALIDATION
 * ---------------------------------------------------------------------
 *
 * The termination function validates and normalizes the supplied result
 * before accepting it.
 *
 * Common requirements:
 *
 * - The result must be an object literal.
 * - The `ok` property must exist and be a boolean.
 *
 * Success result requirements:
 *
 * - `message`, when provided, must be a string.
 * - An empty or whitespace-only `message` is rejected.
 * - Valid messages are trimmed before being stored.
 *
 * Failure result requirements:
 *
 * - `reason` must exist and be either `'error'` or `'user_error'`.
 *
 * - For `'error'`:
 *   - `error` must exist and be an instance of {@link Error}.
 *
 * - For `'user_error'`:
 *   - `message` must exist, be a non-empty string, and is trimmed.
 *   - `meta`, when provided, must be an object literal.
 *   - `meta.source`, when provided, must be a non-empty string and is
 *     trimmed before being stored.
 *
 * Properties that are not explicitly validated are left unchanged.
 *
 * Validation distinguishes between:
 *
 * - `TypeError` — a supplied value has an invalid type.
 * - `SyntaxError` — a required property is missing or a value violates
 *   a structural or content constraint.
 * - `Error` — termination was attempted more than once.
 *
 * ---------------------------------------------------------------------
 * 🔷 MIDDLEWARE ERROR HANDLING
 * ---------------------------------------------------------------------
 *
 * Each middleware invocation is wrapped in a `try/catch`.
 *
 * If a middleware throws or rejects, its error is converted into an
 * error termination result:
 *
 * `{ ok: false, reason: 'error', error }`
 *
 * This stops the middleware chain and prevents subsequent middleware
 * and the action from executing.
 *
 * The converted error is subsequently rethrown during termination
 * processing, preserving the failure for the caller's normal error
 * handling.
 *
 * Errors thrown while validating a termination result are not silently
 * converted into another termination result. In particular, an invalid
 * result supplied through `terminate` ({@link MiddlewareTerminateFunction}) propagates as a validation
 * error.
 *
 * ---------------------------------------------------------------------
 * 🔷 EXECUTION STATE
 * ---------------------------------------------------------------------
 *
 * Each invocation of the composed handler maintains its own execution state:
 *
 * - `terminationResult` — the accepted termination result, if any.
 * - `terminated` — indicates whether the middleware pipeline has terminated.
 * - `processed` — tracks the number of middleware functions completed.
 *
 * This state is local to the returned handler invocation. Calling the
 * composed handler multiple times creates independent pipeline executions.
 *
 * The original {@link CommandContext} instance is passed unchanged to every
 * middleware function and to the optional action.
 *
 * ---------------------------------------------------------------------
 * 🔷 ACTION EXECUTION
 * ---------------------------------------------------------------------
 *
 * The action is optional.
 *
 * When supplied, it is invoked only after every middleware function has
 * completed without termination:
 *
 * `await action(ctx)`
 *
 * Its return value is forwarded as the result of the composed handler.
 *
 * If no action is supplied, the pipeline completes with `undefined` after
 * successful middleware execution.
 *
 * Action exceptions and rejected promises propagate directly to the caller;
 * they are not converted into middleware termination results.
 *
 * ---------------------------------------------------------------------
 * 🔷 TERMINAL OUTPUT
 * ---------------------------------------------------------------------
 *
 * Termination results may produce terminal output:
 *
 * | Result | Terminal operation |
 * |--------|--------------------|
 * | Successful termination with a message | `debug(message)` |
 * | Error termination | Rethrows the original error |
 * | User-error termination | `error(message)` |
 * | User-error termination with metadata | `debug(meta)` |
 *
 * Terminal output is performed only after the middleware pipeline has
 * stopped. Successful termination without a message produces no output.
 *
 * ---------------------------------------------------------------------
 * 🔷 IMPLEMENTATION NOTES
 * ---------------------------------------------------------------------
 *
 * - Middleware execution is strictly sequential.
 * - Middleware completion is awaited before advancing the pipeline.
 * - Termination prevents all subsequent middleware and action execution.
 * - The termination result is validated before it is accepted.
 * - The termination result object is normalized in place where applicable.
 * - Middleware exceptions are routed through the same termination handling
 *   mechanism as explicit error termination.
 * - Action exceptions are not intercepted by the middleware error handler.
 * - The composer does not create, clone, or modify the command context.
 *
 * @param {CLICommandMiddlewareHandler[]} middlewares
 * The ordered middleware chain to execute before the action. Each middleware
 * receives the command context and a termination function.
 *
 * @param {CLICommandHandler} [action]
 * The optional action handler to execute after successful completion of the
 * middleware chain. Skipped when middleware terminates the pipeline.
 *
 * @returns {(ctx: CommandContext) => Promise<unknown>}
 * An asynchronous handler that executes the composed middleware/action
 * pipeline and resolves with the action's return value, or `undefined` when
 * no action is executed.
 *
 * @throws {TypeError}
 * If a termination result, or one of its validated properties, has an
 * invalid type.
 *
 * @throws {SyntaxError}
 * If a termination result is missing required properties or violates
 * structural or content constraints.
 *
 * @throws {Error}
 * If termination is attempted more than once, or if middleware terminates
 * the pipeline with an error result. In the latter case, the original
 * middleware error is rethrown.
 *
 * @throws {Error}
 * Any error thrown or rejected by the action handler is propagated unchanged.
 *
 * @since 1.0.0
 */
export function compose(middlewares: CLICommandMiddlewareHandler[], action?: CLICommandHandler): (ctx: CommandContext) => Promise<unknown> {
    return async function run(ctx: CommandContext): Promise<unknown> {
        let terminationResult: MiddlewareTerminateResult | undefined;
        let terminated = false;
        let processed = 0;

        /**
         * Terminates the middleware processing flow and provides a termination result.
         *
         * @param {MiddlewareTerminateResult} result - The termination result.
         */
        const terminate: MiddlewareTerminateFunction = (result: MiddlewareTerminateResult) => {
            if (terminated) {
                throw new Error('terminate() called more than once');
            }

            terminated = true;

            if (result === undefined) {
                throw new SyntaxError(`The command middleware was terminated without specifying the result.`);
            }

            if (!atomix.valueIs.record(result)) {
                throw new TypeError(`The command middleware result must be an object literal, received ${typeof result}.`);
            }

            if (hasOwnProp(result, 'ok')) {
                const value = result.ok;
                if (typeof value !== 'boolean') {
                    throw new TypeError(`The "ok" property of the command middleware result must be a boolean, received ${typeof value}.`);
                }
            } else {
                throw new SyntaxError(`The command middleware result must contain a "ok" property.`);
            }

            if (result.ok) {
                if (hasOwnProp(result, 'message')) {
                    const value = result.message;
                    if (typeof value !== 'string') {
                        throw new TypeError(`The "message" property of the command middleware success result must be a string, received ${typeof value}.`);
                    }

                    if (value.trim().length === 0) {
                        throw new SyntaxError(`The "message" property of the command middleware success result cannot be an empty string.`);
                    }

                    result.message = value.trim();
                }
            } else {
                if (hasOwnProp(result, 'reason')) {
                    const value = result.reason;
                    if (typeof value !== 'string') {
                        throw new TypeError(`The "reason" property of the command middleware failure result must be a string, received ${typeof value}.`);
                    }

                    if (!(value === 'error' || value === 'user_error')) {
                        throw new SyntaxError(`The "reason" property of the command middleware failure result must be "error" or "user_error".`);
                    }

                    if (value === 'error') {
                        if (hasOwnProp(result, 'error')) {
                            const error = result.error;
                            if (!(error instanceof Error)) {
                                throw new TypeError(`The "error" property of the command middleware error result must be an instance of Error, received ${typeof error}.`);
                            }
                        } else {
                            throw new SyntaxError(`The command middleware error result must contain an "error" property.`);
                        }
                    }

                    if (value === 'user_error') {
                        if (hasOwnProp(result, 'message')) {
                            const message = result.message;
                            if (typeof message !== 'string') {
                                throw new TypeError(`The "message" property of the command middleware user error result must be a string, received ${typeof message}.`);
                            }

                            if (message.trim().length === 0) {
                                throw new SyntaxError(`The "message" property of the command middleware user error result cannot be an empty string.`);
                            }

                            result.message = message.trim();
                        } else {
                            throw new SyntaxError(`The command middleware user error result must contain a "message" property.`);
                        }

                        if (hasOwnProp(result, 'meta')) {
                            if (!atomix.valueIs.record(result.meta)) {
                                throw new TypeError(`The "meta" property of the command middleware user error result must be an object literal, received ${typeof result.meta}.`);
                            }

                            const meta = result.meta;
                            if (hasOwnProp(meta, 'source')) {
                                const source = meta.source;
                                if (typeof source !== 'string') {
                                    throw new TypeError(`The "source" property of the "meta" property of the command middleware user error result must be a string, received ${typeof source}.`);
                                }

                                if (source.trim().length === 0) {
                                    throw new SyntaxError(`The "source" property of the "meta" property of the command middleware user error result cannot be an empty string.`);
                                }

                                meta.source = source.trim();
                            }
                        }
                    }
                } else {
                    throw new SyntaxError(`The command middleware failure result must contain a "reason" property.`);
                }
            }

            terminationResult = result;
        }

        while (processed < middlewares.length && !terminated) {
            const mdware = middlewares[processed];

            try {
                await mdware(ctx, terminate);
                processed++;
            } catch (error) {
                terminate({ ok: false, reason: 'error', error: error as Error });
            }
        }

        if (terminated) {
            const res = terminationResult!;
            if (res.ok) {
                if (res.message) { zexiTerminal.debug(res.message); }
            } else {
                if (res.reason === 'error') {
                    throw res.error;
                }

                if (res.reason === 'user_error') {
                    zexiTerminal.error(res.message.trim());
                    if (res.meta) {
                        if (typeof res.meta.source === 'string') { res.meta.source = res.meta.source.trim() }
                        zexiTerminal.error(res.meta);
                    }
                }
            }
            return;
        }

        return await action?.(ctx);
    }
}