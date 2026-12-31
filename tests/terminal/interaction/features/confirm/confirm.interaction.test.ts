import { ConfirmFeature, SelectionFeature } from "@/core/terminal/interaction/features";
import type { ZexiTerminalInteractionsCore } from "@/core/terminal/interaction/core/interactions";
import type { TerminalChoiceFormat, TerminalSelectionOptions } from "@/core/terminal/interaction/features/selection";

describe("ConfirmFeature", () => {
    const core = {} as ZexiTerminalInteractionsCore;

    let selectSpy: ReturnType<typeof spyOn>;

    const success = (id: string, label: string) => ({
        status: 'success' as const,
        selected: [{ id, label }]
    });

    const cancelled = (type: 'soft' | 'hard') => ({
        status: 'cancelled' as const,
        type
    });

    beforeEach(() => {
        selectSpy = spyOn(
            SelectionFeature.prototype,
            'select'
        );
    });

    afterEach(() => {
        selectSpy.mockRestore();
    });

    describe("static confirm()", () => {
        it("should resolve true when the confirm choice is selected", () => {
            selectSpy.mockResolvedValue(
                success('confirm_choice', 'Yes')
            );

            expect(
                ConfirmFeature.confirm(core, 'Continue?')
            ).resolves.toBe(true);
        });

        it("should resolve false when the cancel choice is selected", () => {
            selectSpy.mockResolvedValue(
                success('cancel_choice', 'No')
            );

            expect(
                ConfirmFeature.confirm(core, 'Continue?')
            ).resolves.toBe(false);
        });

        it("should resolve null when the selection is hard-cancelled", () => {
            selectSpy.mockResolvedValue(cancelled('hard'));

            expect(
                ConfirmFeature.confirm(core, 'Continue?')
            ).resolves.toBe(null);
        });

        it("should resolve false when soft-cancelled with the default action", () => {
            selectSpy.mockResolvedValue(cancelled('soft'));

            expect(
                ConfirmFeature.confirm(core, 'Continue?')
            ).resolves.toBe(false);
        });

        it("should resolve true when soft-cancelled with confirm as the default action", () => {
            selectSpy.mockResolvedValue(cancelled('soft'));

            expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    choices: {
                        default: 'confirm'
                    }
                })
            ).resolves.toBe(true);
        });

        it("should propagate selection failures", () => {
            const error = new Error('Selection failed');

            selectSpy.mockRejectedValue(error);

            expect(
                ConfirmFeature.confirm(core, 'Continue?')
            ).rejects.toBe(error);
        });
    });

    describe("selection configuration", () => {
        it.each(['confirm', 'cancel'] as const)("highlights %s independently of the Escape default", async (highlight) => {
            selectSpy.mockResolvedValue(cancelled('soft'));
            const defaultAction = highlight === 'confirm' ? 'cancel' : 'confirm';

            const result = await ConfirmFeature.confirm(core, 'Continue?', {
                choices: { highlight, default: defaultAction },
                escapeBehavior: 'cancel'
            });

            const choices = selectSpy.mock.calls[0][0].choices;
            expect(choices).toEqual([
                { id: 'cancel_choice', label: 'No', ...(highlight === 'cancel' ? { isDefault: true } : {}) },
                { id: 'confirm_choice', label: 'Yes', ...(highlight === 'confirm' ? { isDefault: true } : {}) }
            ]);
            expect(result).toBe(defaultAction === 'confirm');
        });

        it("should build the default selection configuration", async () => {
            selectSpy.mockResolvedValue(
                success('confirm_choice', 'Yes')
            );

            ConfirmFeature.confirm(core, 'Continue?');

            const options = selectSpy.mock.calls[0][0] as TerminalSelectionOptions;

            expect(options).toMatchObject({
                message: 'Continue?',
                alignment: 'horizontal',
                escapeBehavior: 'ignore',
                choices: [
                    {
                        id: 'cancel_choice',
                        label: 'No'
                    },
                    {
                        id: 'confirm_choice',
                        label: 'Yes'
                    }
                ]
            });
        });

        it("should preserve the original message", () => {
            selectSpy.mockResolvedValue(
                success('confirm_choice', 'Yes')
            );

            ConfirmFeature.confirm(core, '  Continue?  ');

            const options = selectSpy.mock.calls[0][0];

            expect(options.message).toBe('  Continue?  ');
        });

        it("should apply custom choice labels", () => {
            selectSpy.mockResolvedValue(
                success('confirm_choice', 'Proceed')
            );

            ConfirmFeature.confirm(core, 'Continue?', {
                choices: {
                    cancel: 'Abort',
                    confirm: 'Proceed'
                }
            });

            const options = selectSpy.mock.calls[0][0];

            expect(options.choices).toEqual([
                {
                    id: 'cancel_choice',
                    label: 'Abort'
                },
                {
                    id: 'confirm_choice',
                    label: 'Proceed'
                }
            ]);
        });

        it("should support labels provided as records", () => {
            selectSpy.mockResolvedValue(
                success('confirm_choice', 'Proceed')
            );

            ConfirmFeature.confirm(core, 'Continue?', {
                choices: {
                    cancel: { label: 'Abort' },
                    confirm: { label: 'Proceed' }
                }
            });

            const options = selectSpy.mock.calls[0][0];

            expect(options.choices).toEqual([
                {
                    id: 'cancel_choice',
                    label: 'Abort'
                },
                {
                    id: 'confirm_choice',
                    label: 'Proceed'
                }
            ]);
        });

        it("should forward the entry, timeout, and Escape behavior", () => {
            const entry = {} as NonNullable<TerminalSelectionOptions['entry']>;

            selectSpy.mockResolvedValue(
                success('confirm_choice', 'Yes')
            );

            ConfirmFeature.confirm(core, 'Continue?', {
                entry,
                timeoutAfter: 5000,
                escapeBehavior: 'cancel'
            });

            const options = selectSpy.mock.calls[0][0];

            expect(options.entry).toBe(entry);
            expect(options.timeoutAfter).toBe(5000);
            expect(options.escapeBehavior).toBe('cancel');
        });

        it("should forward custom normal and highlighted formats", () => {
            const normal: TerminalChoiceFormat  = {
                color: 'white'               
            };

            const highlighted: TerminalChoiceFormat  = {
                color: 'cyan'
            };

            selectSpy.mockResolvedValue(
                success('confirm_choice', 'Yes')
            );

            ConfirmFeature.confirm(core, 'Continue?', {
                format: {
                    normal,
                    highlighted
                }
            });

            const options = selectSpy.mock.calls[0][0];

            expect(options.format?.normal).toBe(normal);
            expect(options.format?.highlighted).toBe(highlighted);
        });

        it("should retain the confirmation defaults when format overrides are omitted", () => {
            selectSpy.mockResolvedValue(
                success('confirm_choice', 'Yes')
            );

            ConfirmFeature.confirm(core, 'Continue?', {
                format: {}
            });

            const options = selectSpy.mock.calls[0][0];

            expect(options.format?.normal).toBeDefined();
            expect(options.format?.highlighted).toBeDefined();
        });
    });

    describe("validation", () => {
        it("should reject a non-string message", () => {
            expect(
                ConfirmFeature.confirm(core, 123 as never)
            ).rejects.toBeInstanceOf(TypeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject a blank message", () => {
            expect(
                ConfirmFeature.confirm(core, '   ')
            ).rejects.toBeInstanceOf(RangeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject non-record options", () => {
            expect(
                ConfirmFeature.confirm(core, 'Continue?', [] as never)
            ).rejects.toBeInstanceOf(TypeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject non-record choices", () => {
            expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    choices: [] as never
                })
            ).rejects.toBeInstanceOf(TypeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject a non-string default action", () => {
            expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    choices: {
                        default: true as never
                    }
                })
            ).rejects.toBeInstanceOf(TypeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject a blank default action", () => {
            expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    choices: {
                        // @ts-expect-error
                        default: '   '
                    }
                })
            ).rejects.toBeInstanceOf(RangeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject an unsupported default action", () => {
            expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    choices: {
                        default: 'skip' as never
                    }
                })
            ).rejects.toBeInstanceOf(TypeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it.each([
            [true, TypeError],
            ['   ', RangeError],
            ['skip', TypeError]
        ])("rejects an invalid highlight %s", async (highlight, errorType) => {
            await expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    choices: { highlight: highlight as never }
                })
            ).rejects.toBeInstanceOf(errorType);
            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject a non-string choice label", () => {
            expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    choices: {
                        confirm: 123 as never
                    }
                })
            ).rejects.toBeInstanceOf(TypeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject a blank choice label", () => {
            expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    choices: {
                        cancel: '   '
                    }
                })
            ).rejects.toBeInstanceOf(RangeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject an unsupported choice configuration", () => {
            expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    choices: {
                        confirm: true as never
                    }
                })
            ).rejects.toBeInstanceOf(TypeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });

        it("should reject a non-record format", () => {
            expect(
                ConfirmFeature.confirm(core, 'Continue?', {
                    format: [] as never
                })
            ).rejects.toBeInstanceOf(TypeError);

            expect(selectSpy).not.toHaveBeenCalled();
        });
    });

    describe("invocation isolation", () => {
        it("should keep the default action local to each confirmation", () => {
            selectSpy
                .mockResolvedValueOnce(cancelled('soft'))
                .mockResolvedValueOnce(cancelled('soft'));

            const first = ConfirmFeature.confirm(core, 'First?', {
                choices: {
                    default: 'confirm'
                }
            });

            const second = ConfirmFeature.confirm(core, 'Second?');

            expect(first).resolves.toBe(true);
            expect(second).resolves.toBe(false);
        });
    });
});
