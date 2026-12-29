
import TerminalSelectionCore from "@/core/terminal/interaction/core/selection/terminal.selection.core";

describe('TerminalSelectionCore', () => {
    const choices = ['First', 'Second', 'Third'];

    const createCore = (
        options: Partial<ConstructorParameters<typeof TerminalSelectionCore>[0]> = {}
    ) => {
        return new TerminalSelectionCore({
            choices,
            ...options
        });
    };

    describe('constructor', () => {
        it('should create an instance with valid options', () => {
            const core = createCore();

            expect(core).toBeInstanceOf(TerminalSelectionCore);
        });

        it('should reject when options is not a record', () => {
            expect(() => new TerminalSelectionCore(null as any))
                .toThrow(TypeError);

            expect(() => new TerminalSelectionCore('invalid' as any))
                .toThrow(TypeError);
        });

        it('should throw when choices are missing', () => {
            expect(() => new TerminalSelectionCore({} as any))
                .toThrow(SyntaxError);
        });

        it('should reject when choices are not an array', () => {
            expect(() => new TerminalSelectionCore({
                choices: 'First, Second'
            } as any)).toThrow(TypeError);
        });

        it('should reject when choices contain non-string values', () => {
            expect(() => new TerminalSelectionCore({
                choices: ['First', 2]
            } as any)).toThrow(TypeError);
        });

        it('should reject an empty choices array', () => {
            expect(() => new TerminalSelectionCore({
                choices: []
            })).toThrow(Error);
        });

        it('should reject a choices array containing only one item', () => {
            expect(() => new TerminalSelectionCore({
                choices: ['First']
            })).toThrow(Error);
        });

        describe('alignment', () => {
            it('should default to vertical alignment', () => {
                expect(createCore().alignment).toBe('vertical');
            });

            it('should accept vertical alignment', () => {
                expect(createCore({
                    alignment: 'vertical'
                }).alignment).toBe('vertical');
            });

            it('should accept horizontal alignment', () => {
                expect(createCore({
                    alignment: 'horizontal'
                }).alignment).toBe('horizontal');
            });

            it('should reject a non-string alignment', () => {
                expect(() => createCore({
                    alignment: 1 as any
                })).toThrow(TypeError);
            });

            it('should reject an unsupported alignment', () => {
                expect(() => createCore({
                    alignment: 'diagonal' as any
                })).toThrow(Error);
            });

            it('should retain the default when alignment is undefined', () => {
                expect(createCore({
                    alignment: undefined
                }).alignment).toBe('vertical');
            });
        });

        describe('behavior', () => {
            it('should default to single-selection behavior', () => {
                expect(createCore().behavior).toBe('single');
            });

            it('should accept single-selection behavior', () => {
                expect(createCore({
                    behavior: 'single'
                }).behavior).toBe('single');
            });

            it('should accept multi-selection behavior', () => {
                expect(createCore({
                    behavior: 'multi'
                }).behavior).toBe('multi');
            });

            it('should reject a non-string behavior', () => {
                expect(() => createCore({
                    behavior: true as any
                })).toThrow(TypeError);
            });

            it('should reject an unsupported behavior', () => {
                expect(() => createCore({
                    behavior: 'multiple' as any
                })).toThrow(Error);
            });

            it('should retain the default when behavior is undefined', () => {
                expect(createCore({
                    behavior: undefined
                }).behavior).toBe('single');
            });
        });

        describe('escapeBehavior', () => {
            it('should default to cancel behavior', () => {
                expect(createCore().escapeBehavior).toBe('cancel');
            });

            it('should accept cancel behavior', () => {
                expect(createCore({
                    escapeBehavior: 'cancel'
                }).escapeBehavior).toBe('cancel');
            });

            it('should accept ignore behavior', () => {
                expect(createCore({
                    escapeBehavior: 'ignore'
                }).escapeBehavior).toBe('ignore');
            });

            it('should reject a non-string escape behavior', () => {
                expect(() => createCore({
                    escapeBehavior: false as any
                })).toThrow(TypeError);
            });

            it('should reject an unsupported escape behavior', () => {
                expect(() => createCore({
                    escapeBehavior: 'reset' as any
                })).toThrow(Error);
            });

            it('should retain the default when escapeBehavior is undefined', () => {
                expect(createCore({
                    escapeBehavior: undefined
                }).escapeBehavior).toBe('cancel');
            });
        });
    });

    describe('choices', () => {
        it('should expose all configured choices', () => {
            const core = createCore();

            expect(core.choices).toHaveLength(3);
            expect(core.choices.map(choice => choice.id)).toEqual(choices);
        });

        it('should initially highlight the first choice', () => {
            const core = createCore();

            expect(core.choices.map(choice => choice.highlighted)).toEqual([
                true,
                false,
                false
            ]);
        });

        it('should not select any choice initially', () => {
            const core = createCore();

            expect(core.choices.map(choice => choice.selected)).toEqual([
                false,
                false,
                false
            ]);
        });

        it('should return a new choices array on each access', () => {
            const core = createCore();

            expect(core.choices).not.toBe(core.choices);
        });

        it('should preserve the public choice objects between accesses', () => {
            const core = createCore();

            const first = core.choices;
            const second = core.choices;

            for (let index = 0; index < first.length; index++) {
                expect(first[index]).toBe(second[index]);
            }
        });

        it('should expose frozen choice objects', () => {
            const core = createCore();

            for (const choice of core.choices) {
                expect(Object.isFrozen(choice)).toBe(true);
            }
        });

        it('should not allow consumers to modify choice properties', () => {
            const core = createCore();
            const choice = core.choices[0];

            expect(() => {
                (choice as any).selected = true;
            }).toThrow(TypeError);

            expect(choice.selected).toBe(false);
        });

        it('should not allow consumers to modify the internal choices collection', () => {
            const core = createCore();
            const exposedChoices = core.choices;

            exposedChoices.pop();

            expect(core.choices).toHaveLength(3);
        });
    });

    describe('highlightChoice', () => {
        it('should highlight a choice by its identifier', () => {
            const core = createCore();

            const result = core.highlightChoice.byId('Second');

            expect(result).toBe(true);
            expect(core.choices.map(choice => choice.highlighted)).toEqual([
                false,
                true,
                false
            ]);
        });

        it('should return false when the identifier does not exist', () => {
            const core = createCore();

            const result = core.highlightChoice.byId('Missing');

            expect(result).toBe(false);
            expect(core.choices.map(choice => choice.highlighted)).toEqual([
                true,
                false,
                false
            ]);
        });

        it('should remove the highlight from the previously highlighted choice', () => {
            const core = createCore();

            core.highlightChoice.byId('Second');

            expect(core.choices[0].highlighted).toBe(false);
            expect(core.choices[1].highlighted).toBe(true);
        });

        it('should allow highlighting the currently highlighted choice', () => {
            const core = createCore();

            const result = core.highlightChoice.byId('First');

            expect(result).toBe(true);
            expect(core.choices.map(choice => choice.highlighted)).toEqual([
                true,
                false,
                false
            ]);
        });

        it('should not change the selection state when highlighting a choice', () => {
            const core = createCore();

            core.highlightChoice.byId('Second');

            expect(core.choices.map(choice => choice.selected)).toEqual([
                false,
                false,
                false
            ]);
        });
    });

    describe('events', () => {
        it('should emit a highlight change when a choice is highlighted', () => {
            const core = createCore();
            const handler = mock();

            core.on('change', handler);

            core.highlightChoice.byId('Second');

            expect(handler).toHaveBeenCalledTimes(1);
            expect(handler).toHaveBeenCalledWith('highlight');
        });

        it('should not emit a change when the requested choice does not exist', () => {
            const core = createCore();
            const handler = mock();

            core.on('change', handler);

            core.highlightChoice.byId('Missing');

            expect(handler).not.toHaveBeenCalled();
        });
    });

    describe('session', () => {
        it('should expose the input session', () => {
            const core = createCore();

            expect(core.session).toBeDefined();
            expect(core.session).toBe(core.session);
        });
    });
});
