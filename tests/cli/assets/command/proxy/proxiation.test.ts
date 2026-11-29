import { CLIProxiation } from "@/core/cli/kernal/assets/commands/proxy/proxiation";

describe("CLIProxiation", () => {
    describe("initial state", () => {
        it("should be disabled initially", () => {
            const proxiation = new CLIProxiation();

            expect(proxiation.enabled).toBe(false);
        });

        it("should have an undefined type initially", () => {
            const proxiation = new CLIProxiation();

            expect(proxiation.type).toBeUndefined();
        });
    });

    describe("type assignment", () => {
        it.each([
            "delegator",
            "dispatcher"
        ] as const)("should enable proxiation when assigned the %s type", (type) => {
            const proxiation = new CLIProxiation();

            proxiation.type = type;

            expect(proxiation.enabled).toBe(true);
            expect(proxiation.type).toBe(type);
        });

        it("should preserve the assigned type", () => {
            const proxiation = new CLIProxiation();

            proxiation.type = "delegator";

            expect(proxiation.type).toBe("delegator");
        });

        it("should throw an invariant violation when assigning the type more than once", () => {
            const proxiation = new CLIProxiation();

            proxiation.type = "delegator";

            expect(() => {
                proxiation.type = "dispatcher";
            }).toThrow(
                new Error(
                    'Invariant violation: Unable to set proxiation type to "dispatcher" because it has already been set to "delegator"'
                )
            );
        });

        it("should throw an invariant violation when assigning the same type more than once", () => {
            const proxiation = new CLIProxiation();

            proxiation.type = "dispatcher";

            expect(() => {
                proxiation.type = "dispatcher";
            }).toThrow(
                new Error(
                    'Invariant violation: Unable to set proxiation type to "dispatcher" because it has already been set to "dispatcher"'
                )
            );
        });

        it("should preserve its original state after a rejected reassignment", () => {
            const proxiation = new CLIProxiation();

            proxiation.type = "delegator";

            expect(() => {
                proxiation.type = "dispatcher";
            }).toThrow();

            expect(proxiation.enabled).toBe(true);
            expect(proxiation.type).toBe("delegator");
        });
    });
});