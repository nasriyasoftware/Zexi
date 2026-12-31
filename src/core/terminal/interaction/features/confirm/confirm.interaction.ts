import atomix from "@nasriya/atomix";
import consoleStyler from '../../../styling/styler';
import { SelectionFeature } from "../selection";
import { ZexiTerminalInteractionsCore } from "../../core/interactions";
import type { TerminalConfirmOptions } from "./types";
import type { TerminalSelectionConfigs, TerminalSelectionOptions } from "../selection";

const hasOwnProp = atomix.dataTypes.record.hasOwnProperty;

/**
 * Default presentation settings for the confirmation choices.
 *
 * Normal choices use white text on a bright black background. The highlighted
 * choice uses black text on a bright cyan background. Selected formatting is
 * left unspecified here so the selection feature can apply its defaults.
 *
 * A copy is made for each confirmation before option overrides are applied.
 *
 * @internal
 * @since 1.0.4
 */
const DEFAULT_FORMATS: TerminalSelectionConfigs['format'] = {
    normal: {
        color: consoleStyler.ansi.color.fg.normal.white,
        bgColor: consoleStyler.ansi.color.bg.bright.black,
        style: undefined
    },
    highlighted: {
        color: consoleStyler.ansi.color.fg.normal.black,
        bgColor: consoleStyler.ansi.color.bg.bright.cyan,
        style: undefined
    },
    selected: {
        color: undefined,
        bgColor: undefined,
        style: undefined
    }
}

/**
 * ---------------------------------------------------------------------
 * 🔷 INTERACTIVE CONFIRMATION FEATURE
 * ---------------------------------------------------------------------
 *
 * Implements confirmation using the terminal's selection feature.
 *
 * The feature converts a confirmation request into a horizontal selection
 * containing a cancel choice and a confirm choice. It translates the selection
 * result into a boolean or `null`.
 *
 * ---------------------------------------------------------------------
 * 🔷 RESPONSIBILITIES
 * ---------------------------------------------------------------------
 *
 * The confirmation feature is responsible for:
 *
 * - Validating the confirmation message and confirmation-specific options.
 * - Building the selection options with stable choice identifiers.
 * - Applying custom labels and confirmation presentation defaults.
 * - Forwarding entry, Escape behavior, and timeout settings to selection.
 * - Mapping submitted and cancelled selection results to confirmation results.
 *
 * Rendering, keyboard handling, entry lifecycle, session acquisition, and
 * timeout management are provided by {@link SelectionFeature}.
 *
 * ---------------------------------------------------------------------
 * 🔷 CHOICE MODEL
 * ---------------------------------------------------------------------
 *
 * The selection contains two choices in this order:
 *
 * - `cancel_choice`, labelled `No` by default.
 * - `confirm_choice`, labelled `Yes` by default.
 *
 * Labels can be customized independently. The identifiers remain fixed so
 * result mapping does not depend on the displayed text.
 *
 * The selection uses horizontal alignment and single-selection behavior.
 * The first choice is initially highlighted unless `choices.highlight` is set.
 * The `choices.default` setting controls the result of a soft cancellation.
 *
 * ---------------------------------------------------------------------
 * 🔷 RESPONSE MODEL
 * ---------------------------------------------------------------------
 *
 * A submitted confirm choice resolves to `true`. A submitted cancel choice
 * resolves to `false`.
 *
 * Escape is ignored by default. When `escapeBehavior` is `cancel`, Escape
 * produces a soft cancellation and the feature resolves to the configured
 * `choices.default` action. Its default is `cancel`, which resolves to `false`.
 * A configured `confirm` action resolves to `true` on Escape.
 *
 * Ctrl+C produces a hard cancellation and resolves to `null`. A timeout or
 * selection failure rejects the returned promise.
 *
 * ---------------------------------------------------------------------
 * 🔷 ENTRY AND FORMATTING
 * ---------------------------------------------------------------------
 *
 * The selection feature creates an entry when none is supplied. A supplied
 * entry is reused and remains under the caller's lifecycle ownership.
 *
 * Confirmation supplies its own normal and highlighted formats. Overrides
 * for either state are passed to the selection feature, which fills omitted
 * formatting properties from its own defaults. Selected formatting uses the
 * selection feature's defaults.
 *
 * ---------------------------------------------------------------------
 * 🔷 ARCHITECTURAL ROLE
 * ---------------------------------------------------------------------
 *
 * `ConfirmFeature` extends {@link SelectionFeature} to reuse the selection
 * interaction. Its static `confirm()` method creates a fresh feature instance
 * for each request, keeping the configured default action local to that
 * invocation.
 *
 * @internal
 * @since 1.0.4
 */
export class ConfirmFeature extends SelectionFeature {
    /**
     * ---------------------------------------------------------------------
     * 🔷 DEFAULT ACTION
     * ---------------------------------------------------------------------
     *
     * Action returned when the selection reports a soft cancellation.
     *
     * The initial value is `cancel`. The value is updated from
     * `options.choices.default` when that property is supplied.
     *
     * @internal
     * @since 1.0.4
     */
    #_defaultAction: 'cancel' | 'confirm' = 'cancel';

    /**
     * Initializes the confirmation feature with the owning terminal's
     * shared interaction core.
     *
     * @param core - The owning terminal's shared interaction core.
     *
     * @internal
     * @since 1.0.4
     */
    constructor(core: ZexiTerminalInteractionsCore) {
        super(core);
    }

    /**
     * Helpers for validating confirmation options and adapting them to the
     * selection feature's configuration.
     *
     * @internal
     * @since 1.0.4
     */
    readonly #_helpers = {
        /**
         * -----------------------------------------------------------------
         * 🔷 CONFIRMATION CONFIGURATION
         * -----------------------------------------------------------------
         *
         * Builds the options passed to the selection feature.
         *
         * Each invocation starts with the cancel and confirm choices,
         * horizontal alignment, confirmation formatting, and Escape ignored.
         * The selection feature supplies its default single-selection
         * behavior.
         *
         * -----------------------------------------------------------------
         * 🔷 MESSAGE VALIDATION
         * -----------------------------------------------------------------
         *
         * The message must be a string containing at least one
         * non-whitespace character. The original message is passed through
         * without adding punctuation.
         *
         * -----------------------------------------------------------------
         * 🔷 CHOICE CONFIGURATION
         * -----------------------------------------------------------------
         *
         * The logical choices retain their identifiers:
         *
         * - `cancel_choice` represents `cancel`.
         * - `confirm_choice` represents `confirm`.
         *
         * A label can be supplied directly as a string or through a record
         * with a `label` property. Supplied labels must be non-blank strings.
         * Selection validation trims labels and requires them to be unique.
         *
         * `choices.default` accepts `confirm` or `cancel` and updates the
         * action used for soft cancellation. `choices.highlight` independently
         * controls the initial highlight. The choices remain in cancel,
         * confirm order.
         *
         * -----------------------------------------------------------------
         * 🔷 SELECTION OPTIONS
         * -----------------------------------------------------------------
         *
         * The entry, timeout, and Escape behavior are forwarded to selection
         * for validation and handling.
         *
         * Omitting `escapeBehavior` retains the confirmation default of
         * `ignore`. An explicitly supplied `undefined` is forwarded and
         * selection applies its default of `cancel`.
         *
         * Normal and highlighted format overrides replace the corresponding
         * confirmation format record. Selection fills omitted properties
         * using its own formatting defaults. Selected formatting remains
         * governed by the selection feature.
         *
         * @param message - Message describing the action to confirm.
         * @param options - Optional confirmation configuration.
         * @returns Selection options for the confirmation interaction.
         *
         * @throws {TypeError} If the message or a supplied confirmation
         *     option has an invalid type or value.
         * @throws {RangeError} If the message, a label, or the default action
         *     is blank.
         *
         * @internal
         * @since 1.0.4
         */
        buildOptions: (
            message: string,
            options?: TerminalConfirmOptions
        ): TerminalSelectionOptions => {
            const cancelChoice = {
                id: 'cancel_choice',
                label: 'No',
            }

            const confirmChoice = {
                id: 'confirm_choice',
                label: 'Yes',
            }

            const configs: TerminalSelectionOptions = {
                message: '',
                choices: [cancelChoice, confirmChoice],
                alignment: 'horizontal',
                format: atomix.dataTypes.object.smartClone(DEFAULT_FORMATS),
                escapeBehavior: 'ignore'
            };

            {
                // Validate the message
                if (typeof message !== 'string') {
                    throw new TypeError(`The confirm 'message' is expected to be a string, instead got ${typeof message}`);
                }

                if (message.trim().length === 0) {
                    throw new RangeError(`The confirm 'message' is expected to be a non-empty string.`);
                }

                configs.message = message;
            }

            if (options !== undefined) {
                if (!atomix.valueIs.record(options)) {
                    throw new TypeError(`The confirm 'options' property (when provided) is expected to a record, instead got ${typeof options}`);
                }

                if (hasOwnProp(options, 'entry')) {
                    configs.entry = options.entry;
                }

                if (hasOwnProp(options, 'timeoutAfter')) {
                    configs.timeoutAfter = options.timeoutAfter;
                }

                if (hasOwnProp(options, 'escapeBehavior')) {
                    configs.escapeBehavior = options.escapeBehavior;
                }

                if (hasOwnProp(options, 'choices') && options.choices !== undefined) {
                    const choices = options.choices;

                    if (!atomix.valueIs.record(choices)) {
                        throw new TypeError(`The confirm 'options.choices' property (when provided) is expected to be a record, instead got ${typeof choices}`);
                    }

                    if (hasOwnProp(choices, 'default') && choices.default !== undefined) {

                        if (typeof choices.default !== 'string') {
                            throw new TypeError(`The confirm 'options.choices.default' property (when provided) is expected to be a string, instead got ${typeof choices.default}`);
                        }

                        if (choices.default.trim().length === 0) {
                            throw new RangeError(`The confirm 'options.choices.default' property (when provided) must be a non-empty string, instead got a blank string`);
                        }

                        if (choices.default === 'cancel' || choices.default === 'confirm') {
                            this.#_defaultAction = choices.default;
                        } else {
                            throw new TypeError(`The confirm 'options.choices.default' property (when provided) is expected to be either "confirm" or "cancel", instead got ${choices.default}`);
                        }
                    }

                    if (hasOwnProp(choices, 'highlight') && choices.highlight !== undefined) {
                        if (typeof choices.highlight !== 'string') {
                            throw new TypeError(`The confirm 'options.choices.highlight' property (when provided) is expected to be a string, instead got ${typeof choices.highlight}`);
                        }

                        if (choices.highlight.trim().length === 0) {
                            throw new RangeError(`The confirm 'options.choices.highlight' property (when provided) must be a non-empty string, instead got a blank string`);
                        }

                        if (choices.highlight === 'confirm') {
                            Object.assign(confirmChoice, { isDefault: true });
                        } else if (choices.highlight === 'cancel') {
                            Object.assign(cancelChoice, { isDefault: true });
                        } else {
                            throw new TypeError(`The confirm 'options.choices.highlight' property (when provided) is expected to be either "confirm" or "cancel", instead got ${choices.highlight}`);
                        }
                    }

                    /**
                     * Validates a direct or nested choice label.
                     *
                     * The nested flag determines the property name reported
                     * in the validation error.
                     *
                     * @param label - Value and choice location to validate.
                     * @throws {TypeError} If the label is not a string.
                     * @throws {RangeError} If the label is blank.
                     *
                     * @internal
                     * @since 1.0.4
                     */
                    const validateLabel = (label: {
                        value: string,
                        nested: boolean,
                        type: 'confirm' | 'cancel'
                    }) => {
                        const prop = `options.choices.${label.type}${label.nested ? '.label' : ''}`;

                        if (typeof label.value !== 'string') {
                            throw new TypeError(`The confirm '${prop}' property (when provided) is expected to be a string, instead got ${typeof label.value}`);
                        }

                        if (label.value.trim().length === 0) {
                            throw new RangeError(`The confirm '${prop}' property (when provided) must be a non-empty string, instead got a blank string`);
                        }
                    }

                    if (hasOwnProp(choices, 'confirm') && choices.confirm !== undefined) {
                        const confirm = choices.confirm;

                        if (typeof confirm === 'string') {
                            validateLabel({
                                value: confirm,
                                type: 'confirm',
                                nested: false
                            });

                            confirmChoice.label = confirm;
                        } else if (atomix.valueIs.record(confirm)) {

                            if (hasOwnProp(confirm, 'label') && confirm.label !== undefined) {
                                validateLabel({
                                    value: confirm.label,
                                    type: 'confirm',
                                    nested: true
                                });

                                confirmChoice.label = confirm.label;
                            }
                        } else {
                            throw new TypeError(`The confirm 'options.choices.confirm' is expected to be either a string or a record, instead got ${typeof confirm}`);
                        }
                    }

                    if (hasOwnProp(choices, 'cancel') && choices.cancel !== undefined) {
                        const cancel = choices.cancel;

                        if (typeof cancel === 'string') {
                            validateLabel({
                                value: cancel,
                                type: 'cancel',
                                nested: false
                            });

                            cancelChoice.label = cancel;
                        } else if (atomix.valueIs.record(cancel)) {

                            if (hasOwnProp(cancel, 'label') && cancel.label !== undefined) {
                                validateLabel({
                                    value: cancel.label,
                                    type: 'cancel',
                                    nested: true
                                });

                                cancelChoice.label = cancel.label;
                            }
                        } else {
                            throw new TypeError(`The confirm 'options.choices.cancel' is expected to be either a string or a record, instead got ${typeof cancel}`);
                        }
                    }
                }

                if (hasOwnProp(options, 'format') && options.format !== undefined) {
                    const format = options.format;

                    if (!atomix.valueIs.record(format)) {
                        throw new TypeError(`The confirm 'options.format' property (when provided) is expected to be a record, instead got ${typeof format}`);
                    }

                    if (hasOwnProp(format, 'normal') && format.normal !== undefined) {
                        configs.format!.normal = format.normal;
                    }

                    if (hasOwnProp(format, 'highlighted') && format.highlighted !== undefined) {
                        configs.format!.highlighted = format.highlighted;
                    }
                }
            }

            return configs;
        }
    }

    /**
     * ---------------------------------------------------------------------
     * 🔷 CONFIRMATION EXECUTION
     * ---------------------------------------------------------------------
     *
     * Builds the selection configuration, starts the selection interaction,
     * and translates its result into the confirmation result.
     *
     * ---------------------------------------------------------------------
     * 🔷 SELECTION RESULTS
     * ---------------------------------------------------------------------
     *
     * A successful selection contains the identifier of the submitted
     * choice. The confirm identifier resolves to `true` and the cancel
     * identifier resolves to `false`.
     *
     * A soft cancellation occurs when Escape is pressed with Escape
     * cancellation enabled. It resolves to the configured default action.
     * A hard cancellation, such as Ctrl+C, resolves to `null`.
     *
     * The initial highlight defaults to the cancel choice. The configured
     * default action applies when a soft cancellation occurs.
     *
     * ---------------------------------------------------------------------
     * 🔷 LIFECYCLE AND ERRORS
     * ---------------------------------------------------------------------
     *
     * The selection feature manages the entry, input session, and timeout.
     * It finalizes entries it creates when submission, cancellation, or
     * timeout is displayed. A supplied entry remains caller-owned.
     *
     * Validation, session acquisition, and timeout errors propagate through
     * the returned promise.
     *
     * @param message - Non-blank message describing the action to confirm.
     * @param options - Optional labels, default action, formatting, entry,
     *     Escape behavior, and timeout settings.
     * @returns A promise resolving to `true` for confirmation, `false` for
     *     the cancel choice, or the default action on soft cancellation.
     *     Hard cancellation resolves to `null`.
     *
     * @throws {TypeError} If the message or a supplied option has an invalid
     *     type or unsupported value.
     * @throws {RangeError} If the message or a label is blank, labels are
     *     duplicated, or the timeout is negative.
     * @throws {Error} If selection startup fails or the timeout expires.
     *
     * @internal
     * @since 1.0.4
     */
    async confirm(
        message: string,
        options?: TerminalConfirmOptions
    ): Promise<boolean | null> {
        const selectionOptions = this.#_helpers.buildOptions(message, options);

        const selectionRes = await this.select(selectionOptions);

        if (selectionRes.status === 'cancelled') {
            if (selectionRes.type === 'soft') {
                return this.#_defaultAction === 'confirm';
            }

            return null;
        }

        return selectionRes.selected[0].id === 'confirm_choice';
    }

    /**
     * ---------------------------------------------------------------------
     * 🔷 CONFIRMATION ORCHESTRATION
     * ---------------------------------------------------------------------
     *
     * Creates a new confirmation feature and runs its confirmation
     * operation with the supplied message and options.
     *
     * Each invocation owns its default action. Selection setup, rendering,
     * input handling, and cleanup are performed by the instance and its
     * inherited selection feature.
     *
     * @param core - The owning terminal's shared interaction core.
     * @param message - Non-blank message describing the action to confirm.
     * @param options - Optional confirmation configuration.
     * @returns A promise resolving to the confirmation result or `null`
     *     after hard cancellation.
     *
     * @throws {TypeError} If the message or an option has an invalid type
     *     or unsupported value.
     * @throws {RangeError} If the message or a label is blank, labels are
     *     duplicated, or the timeout is negative.
     * @throws {Error} If selection startup fails or the timeout expires.
     *
     * @internal
     * @since 1.0.4
     */
    static async confirm(
        core: ZexiTerminalInteractionsCore,
        message: string,
        options?: TerminalConfirmOptions
    ) {
        return new ConfirmFeature(core).confirm(message, options);
    }
}
