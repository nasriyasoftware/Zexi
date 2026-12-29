
import { SelectionFeature } from "@/core/terminal/interaction/features";
import type { ZexiTerminalInteractionsCore } from "@/core/terminal/interaction/core/interactions";

describe('SelectionFeature', () => {
    const validOptions = {
        message: 'Choose an option:',
        choices: ['First', 'Second']
    };

    const createCore = (
        createEntry = mock().mockResolvedValue({} as any)
    ) => {
        const core = {
            createEntry
        } as unknown as ZexiTerminalInteractionsCore;

        return { core, createEntry };
    };

    describe('select', () => {
        describe('option validation', () => {
            it('should reject when options are undefined', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, undefined as any))
                    .rejects.toThrow(SyntaxError);
            });

            it('should reject when options are not a record', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, null as any))
                    .rejects.toThrow(TypeError);
            });

            it('should reject when the message is missing', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    choices: ['First', 'Second']
                } as any)).rejects.toThrow(Error);
            });

            it('should reject when the message is not a string', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    message: 123
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject when the message is blank', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    message: '   '
                })).rejects.toThrow(RangeError);
            });

            it('should reject when choices are missing', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    message: validOptions.message
                } as any)).rejects.toThrow(Error);
            });

            it('should reject when choices are not an array', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: 'First, Second'
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject when fewer than two choices are supplied', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: ['First']
                })).rejects.toThrow(RangeError);
            });

            it('should reject when a choice is neither a string nor a record', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: ['First', 123]
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject when a choice label is missing', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: ['First', {}]
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject when a choice label is not a string', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: ['First', { label: 123 }]
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject when a choice label is blank', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: ['First', '   ']
                })).rejects.toThrow(RangeError);
            });

            it('should reject duplicate choice labels after trimming', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: ['First', ' First ']
                })).rejects.toThrow(RangeError);
            });

            it('should reject when a choice identifier is not a string', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: [
                        'First',
                        { label: 'Second', id: 123 }
                    ]
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject when a choice identifier is blank', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: [
                        'First',
                        { label: 'Second', id: '   ' }
                    ]
                })).rejects.toThrow(RangeError);
            });

            it('should reject duplicate choice identifiers', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: [
                        { label: 'First', id: 'same' },
                        { label: 'Second', id: 'same' }
                    ]
                })).rejects.toThrow(Error);
            });

            it('should reject when isDefault is not a boolean', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: [
                        { label: 'First', isDefault: 'yes' },
                        'Second'
                    ]
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject when multiple choices are marked as default', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    choices: [
                        { label: 'First', isDefault: true },
                        { label: 'Second', isDefault: false }
                    ]
                })).rejects.toThrow(SyntaxError);
            });
        });

        describe('interaction settings', () => {
            it('should reject an unsupported alignment', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    alignment: 'diagonal'
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject an unsupported selection behavior', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    behavior: 'multiple'
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject an unsupported escape behavior', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    escapeBehavior: 'reset'
                } as any)).rejects.toThrow(TypeError);
            });
        });

        describe('timeout validation', () => {
            it('should reject a non-numeric timeout', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    timeoutAfter: '1000'
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject a non-integer timeout', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    timeoutAfter: 1.5
                })).rejects.toThrow(TypeError);
            });

            it('should reject a negative timeout', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    timeoutAfter: -1
                })).rejects.toThrow(RangeError);
            });

            it('should accept zero as a disabled timeout', () => {
                const { core, createEntry } = createCore();

                SelectionFeature.select(core, {
                    ...validOptions,
                    timeoutAfter: 0
                });

                expect(createEntry).toHaveBeenCalledTimes(1);
            });
        });

        describe('format validation', () => {
            it('should reject a non-record format', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    format: 'invalid'
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject a non-record state format', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    format: {
                        normal: 'invalid'
                    }
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject a non-string foreground color', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    format: {
                        normal: {
                            color: 123
                        }
                    }
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject a non-string background color', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    format: {
                        normal: {
                            bgColor: 123
                        }
                    }
                } as any)).rejects.toThrow(TypeError);
            });

            it('should reject an unsupported style value', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    format: {
                        normal: {
                            style: 123
                        }
                    }
                } as any)).rejects.toThrow(TypeError);
            });
        });

        describe('entry validation', () => {
            it('should reject when the supplied entry is not a TerminalCell', () => {
                const { core } = createCore();

                expect(SelectionFeature.select(core, {
                    ...validOptions,
                    entry: {}
                } as any)).rejects.toThrow(TypeError);
            });
        });

        describe('startup', () => {
            it('should create a terminal entry when no entry is supplied', () => {
                const createEntry = mock().mockResolvedValue({} as any);
                const { core } = createCore(createEntry);

                SelectionFeature.select(core, validOptions);

                expect(createEntry).toHaveBeenCalledTimes(1);
            });

            it('should reject when terminal entry creation fails', () => {
                const error = new Error('Entry creation failed.');
                const createEntry = mock().mockRejectedValue(error);
                const { core } = createCore(createEntry);

                expect(SelectionFeature.select(core, validOptions))
                    .rejects.toBe(error);
            });

            it('should create a new feature instance for each invocation', () => {
                const createEntry = mock().mockResolvedValue({} as any);
                const { core } = createCore(createEntry);

                SelectionFeature.select(core, validOptions);
                SelectionFeature.select(core, validOptions);

                expect(createEntry).toHaveBeenCalledTimes(2);
            });
        });
    });
});
