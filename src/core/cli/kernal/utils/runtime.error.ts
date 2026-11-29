/**
 * CLI Runtime Error
 * -----------------
 *
 * Represents a runtime failure attributable to the CLI consumer.
 *
 * `CLIRuntimeError` distinguishes consumer-caused failures from unexpected
 * internal application errors, allowing the CLI application runner to
 * handle each category appropriately.
 *
 * Conceptually, this corresponds to HTTP 4xx client errors: the application
 * is operating as expected, but the consumer has supplied invalid input,
 * performed an invalid operation, or otherwise caused the failure.
 *
 * ---------------------------------------------------------------------
 * 🔷 PURPOSE
 * ---------------------------------------------------------------------
 *
 * The CLI runtime distinguishes between two broad categories of failures:
 *
 * - **Consumer errors (`CLIRuntimeError`):** Failures attributable to the
 *   consumer's input, actions, or configuration.
 *
 * - **Internal errors:** Unexpected failures originating from the
 *   application implementation or its underlying infrastructure.
 *
 * This distinction allows the application runner to determine whether
 * a failure should be presented as a consumer-facing error or treated
 * as an unexpected application failure.
 *
 * ---------------------------------------------------------------------
 * 🔷 ERROR MESSAGE AND CAUSE
 * ---------------------------------------------------------------------
 *
 * `CLIRuntimeError` accepts either an error message or an existing
 * {@link Error} instance as its primary argument.
 *
 * **`message` — Consumer-facing error**
 *
 * When a string is supplied, it becomes the consumer-facing error message.
 *
 * When an {@link Error} instance is supplied, its `message` property
 * becomes the consumer-facing error message.
 *
 * **`cause` — Underlying error**
 *
 * When an {@link Error} instance is supplied, that same instance is
 * automatically retained through the standard `Error.cause` property.
 *
 * When a string is supplied, no cause is assigned.
 *
 * This allows the runner to present a clear error message while preserving
 * the original error for diagnostic purposes.
 *
 * For example:
 *
 * ```ts
 * throw CLIRuntimeError.create(
 *     new Error('Unable to process the requested command.')
 * );
 * ```
 *
 * The resulting error exposes the original error's message through
 * `message` and retains the original error instance through `cause`.
 *
 * ---------------------------------------------------------------------
 * 🔷 APPLICATION RUNNER INTEGRATION
 * ---------------------------------------------------------------------
 *
 * The application runner uses this error type to distinguish
 * consumer-caused failures from unexpected internal failures.
 *
 * The appropriate handling depends on the execution context.
 *
 * **Internal execution / testing:**
 *
 * When the application is running internally, such as during testing,
 * the runner can rethrow the error. This allows the calling code or
 * test framework to inspect its message, classification, and cause.
 *
 * **Normal CLI execution:**
 *
 * When the application is running as a CLI process, the runner can display
 * the error's `message` to the terminal and explicitly terminate the
 * process.
 *
 * `CLIRuntimeError` does not perform this handling itself. It provides
 * the classification and information required by the application runner
 * to make that decision.
 *
 * ---------------------------------------------------------------------
 * 🔷 ERROR CLASSIFICATION
 * ---------------------------------------------------------------------
 *
 * Only failures genuinely attributable to the consumer should be wrapped
 * in this error type.
 *
 * Examples include:
 *
 * - Invalid command-line arguments supplied by the consumer.
 * - Unsupported commands or options.
 * - Invalid values supplied to a command.
 * - Incorrect consumer-provided configuration.
 * - Consumer actions that violate the CLI's expected usage.
 *
 * Unexpected implementation defects, internal invariant violations, and
 * failures originating from the CLI infrastructure should not be
 * classified as consumer errors merely because they occur during command
 * execution.
 *
 * Correct classification allows the runner to distinguish errors that
 * the consumer can correct from errors that require investigation by
 * maintainers.
 *
 * @since 1.0.0
 */
class CLIRuntimeError extends Error {

    /**
     * Creates a new CLI runtime error.
     *
     * @param {Error | string} error
     * The error message or original error. When a string is supplied, it
     * becomes the runtime error's message. When an {@link Error} instance
     * is supplied, its message is used and the original instance is
     * automatically retained as the runtime error's cause.
     */
    constructor(error: Error | string) {
        const cause = error instanceof Error ? error : undefined;
        const message = cause ? cause.message : error as string;

        super(message, { cause });
        this.name = "CLIRuntimeError";
    }

    /**
     * Creates a new {@link CLIRuntimeError}.
     *
     * @param {Error | string} error
     * The error message or original error. When a string is supplied, it
     * becomes the runtime error's message. When an {@link Error} instance
     * is supplied, its message is used and the original instance is
     * automatically retained as the runtime error's cause.
     *
     * @returns {CLIRuntimeError}
     * A new CLI runtime error.
     *
     * @example
     * ```ts
     * throw CLIRuntimeError.create(
     *     'The option "--output" is not supported.'
     * );
     * ```
     *
     * @example
     * ```ts
     * try {
     *     await executeCommand();
     * } catch (error) {
     *     throw CLIRuntimeError.create(error as Error);
     * }
     * ```
     *
     * @since 1.0.0
     */
    static create(error: Error | string): CLIRuntimeError {
        return new CLIRuntimeError(error);
    }
}

export default CLIRuntimeError;