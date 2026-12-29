import TerminalFeature from "@/core/terminal/interaction/core/feature";
import { ZexiTerminalInteractionsCore } from "@/core/terminal/interaction/core/interactions";

/**
 * Concrete implementation used to expose the behavior of TerminalFeature
 * for testing purposes.
 */
class TestFeature extends TerminalFeature {
    constructor(core: ZexiTerminalInteractionsCore) {
        super(core);
    }
}

describe('TerminalFeature', () => {
    describe('constructor', () => {
        it('should retain the supplied interaction core', () => {
            const core = {} as ZexiTerminalInteractionsCore;
            const feature = new TestFeature(core);

            expect(feature.core).toBe(core);
        });

        it('should preserve the original core reference', () => {
            const core = {} as ZexiTerminalInteractionsCore;
            const feature = new TestFeature(core);

            expect(feature.core).toBe(core);
            expect(feature.core).not.toBe({});
        });

        it('should retain the same core reference across multiple accesses', () => {
            const core = {} as ZexiTerminalInteractionsCore;
            const feature = new TestFeature(core);

            const firstAccess = feature.core;
            const secondAccess = feature.core;

            expect(firstAccess).toBe(secondAccess);
            expect(firstAccess).toBe(core);
        });
    });

    describe('core property', () => {
        it('should expose the supplied core as an own property', () => {
            const core = {} as ZexiTerminalInteractionsCore;
            const feature = new TestFeature(core);

            expect(Object.hasOwn(feature, 'core')).toBe(true);
        });
    });
});