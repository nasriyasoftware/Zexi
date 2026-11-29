import CLIRuntimeError from "@/core/cli/kernal/utils/runtime.error";

describe("CLIRuntimeError", () => {
    describe("Construction", () => {
        it("Creates an error with the supplied message", () => {
            const error = new CLIRuntimeError(
                'The option "--output" is not supported.'
            );

            expect(error).toBeInstanceOf(Error);
            expect(error).toBeInstanceOf(CLIRuntimeError);
            expect(error.message).toBe(
                'The option "--output" is not supported.'
            );
        });

        it("Creates an error from an existing Error instance", () => {
            const cause = new Error("Underlying failure");
            const error = new CLIRuntimeError(cause);

            expect(error).toBeInstanceOf(CLIRuntimeError);
            expect(error.message).toBe("Underlying failure");
            expect(error.cause).toBe(cause);
        });

        it("Sets the error name to CLIRuntimeError", () => {
            const error = new CLIRuntimeError("Invalid option");

            expect(error.name).toBe("CLIRuntimeError");
        });

        it("Creates an error without an underlying cause when given a string", () => {
            const error = new CLIRuntimeError("Invalid option");

            expect(error.cause).toBeUndefined();
        });

        it("Preserves the original Error instance as the cause", () => {
            const cause = new Error("Underlying failure");
            const error = new CLIRuntimeError(cause);

            expect(error.cause).toBe(cause);
        });
    });

    describe("Properties", () => {
        it("Exposes the supplied message through the standard message property", () => {
            const message = 'The option "--output" is not supported.';
            const error = new CLIRuntimeError(message);

            expect(error.message).toBe(message);
        });

        it("Uses the original Error message as its own message", () => {
            const cause = new Error("Underlying failure");
            const error = new CLIRuntimeError(cause);

            expect(error.message).toBe(cause.message);
        });

        it("Keeps the original Error instance as the cause", () => {
            const cause = new Error("Underlying failure");
            const error = new CLIRuntimeError(cause);

            expect(error.cause).toBe(cause);
        });

        it("Preserves the standard Error stack", () => {
            const error = new CLIRuntimeError("Invalid option");

            expect(error.stack).toBeDefined();
            expect(error.stack).toContain("CLIRuntimeError");
        });
    });

    describe("Factory", () => {
        it("Creates a CLIRuntimeError instance", () => {
            const error = CLIRuntimeError.create("Invalid option");

            expect(error).toBeInstanceOf(CLIRuntimeError);
            expect(error).toBeInstanceOf(Error);
        });

        it("Creates an error with the supplied message", () => {
            const message = 'The option "--output" is not supported.';
            const error = CLIRuntimeError.create(message);

            expect(error.message).toBe(message);
        });

        it("Creates an error from an existing Error instance", () => {
            const cause = new Error("Underlying failure");
            const error = CLIRuntimeError.create(cause);

            expect(error).toBeInstanceOf(CLIRuntimeError);
            expect(error.message).toBe("Underlying failure");
            expect(error.cause).toBe(cause);
        });

        it("Sets the error name to CLIRuntimeError", () => {
            const error = CLIRuntimeError.create("Invalid option");

            expect(error.name).toBe("CLIRuntimeError");
        });

        it("Creates an error without an underlying cause when given a string", () => {
            const error = CLIRuntimeError.create("Invalid option");

            expect(error.cause).toBeUndefined();
        });

        it("Preserves the original Error instance as the cause", () => {
            const cause = new Error("Underlying failure");
            const error = CLIRuntimeError.create(cause);

            expect(error.cause).toBe(cause);
        });

        it("Creates independent error instances", () => {
            const first = CLIRuntimeError.create("First error");
            const second = CLIRuntimeError.create("Second error");

            expect(first).not.toBe(second);
            expect(first.message).not.toBe(second.message);
        });
    });
});