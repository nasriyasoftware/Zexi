import terminalIO from "../../../io";
import TerminalCell from "../../../screen/tom/cells/terminal.cell";
import consoleStyler from "../../../styling/styler";
import TerminalFeature from "../../core/feature";
import type { TerminalConfirmInlineOptions } from "./types";
import type { ZexiTerminalInteractionsCore } from "../../core/interactions";

/**
 * ---------------------------------------------------------------------
 * 🔷 INLINE CONFIRMATION FEATURE
 * ---------------------------------------------------------------------
 *
 * Implements the terminal's inline confirmation interaction.
 *
 * Encapsulates the logic required to request an affirmative or negative
 * response from the user through the terminal's input capture system.
 *
 * The confirmation is displayed as a conventional `[Y/n]` or `[y/N]`
 * prompt, with the capitalization indicating the default response.
 *
 * ---------------------------------------------------------------------
 * 🔷 RESPONSIBILITIES
 * ---------------------------------------------------------------------
 *
 * The confirmation feature is responsible for:
 *
 * - Validating the confirmation message before starting the interaction.
 * - Preparing the terminal entry used to display the confirmation.
 * - Formatting the available responses and their default selection.
 * - Configuring and initiating input capture.
 * - Validating the user's response according to the confirmation rules.
 * - Normalizing the captured response into a boolean result.
 * - Updating the terminal entry with the resulting confirmation state.
 * - Managing the lifecycle of entries created specifically for the
 *   confirmation interaction.
 *
 * Input processing, keyboard event handling, and timeout management remain
 * the responsibility of the terminal's input capture system.
 *
 * ---------------------------------------------------------------------
 * 🔷 RESPONSE MODEL
 * ---------------------------------------------------------------------
 *
 * The feature supports affirmative and negative responses, with an optional
 * default selection.
 *
 * The default selection determines which single-letter response is
 * capitalized in the prompt and which response is selected when the user
 * submits an empty input.
 *
 * Full-word responses (`Yes` and `No`) are accepted regardless of letter
 * casing. Single-letter responses follow the case-sensitive validation
 * rules implemented by the feature.
 *
 * ---------------------------------------------------------------------
 * 🔷 ENTRY MANAGEMENT
 * ---------------------------------------------------------------------
 *
 * The feature can operate with either an externally supplied terminal entry
 * or an entry created specifically for the confirmation.
 *
 * Externally supplied entries are reused and remain under the caller's
 * lifecycle ownership. Entries created by the feature are finalized after
 * the interaction completes, including when input capture fails.
 *
 * ---------------------------------------------------------------------
 * 🔷 ARCHITECTURAL ROLE
 * ---------------------------------------------------------------------
 *
 * `ConfirmInlineFeature` is an internal feature implementation that extends
 * {@link TerminalFeature} to access the shared terminal interaction core.
 *
 * Its static `confirmInline()` method provides the feature's orchestration
 * entry point, while the instance's internal confirmation operation
 * implements the actual interaction.
 *
 * The feature does not own terminal initialization, input infrastructure,
 * or the lifecycle of the shared interaction core.
 *
 * @internal
 * @since 1.0.4
 */
export class ConfirmInlineFeature extends TerminalFeature {
    /**
     * ---------------------------------------------------------------------
     * 🔷 CONSTRUCTOR
     * ---------------------------------------------------------------------
     *
     * Initializes the confirmation feature with the shared terminal
     * interaction core inherited from {@link TerminalFeature}.
     *
     * @param core - The owning terminal's shared interaction core.
     *
     * @since 1.0.4
     */
    constructor(core: ZexiTerminalInteractionsCore) {
        super(core)
    }

    /**
     * ---------------------------------------------------------------------
     * 🔷 CONFIRMATION EXECUTION
     * ---------------------------------------------------------------------
     *
     * Executes the inline confirmation interaction.
     *
     * This operation validates the supplied message, prepares the terminal
     * entry, captures the user's response, and resolves that response into
     * an affirmative or negative result.
     *
     * ---------------------------------------------------------------------
     * 🔷 MESSAGE VALIDATION
     * ---------------------------------------------------------------------
     *
     * The message must be a string containing at least one non-whitespace
     * character.
     *
     * Validation occurs before the terminal entry is created or input
     * capture is started.
     *
     * - A non-string message throws a {@link TypeError}.
     * - An empty or whitespace-only message throws a {@link SyntaxError}.
     *
     * ---------------------------------------------------------------------
     * 🔷 RESPONSE CONFIGURATION
     * ---------------------------------------------------------------------
     *
     * The `default` option determines the default response:
     *
     * - When `true`, the prompt displays `[Y/n]` and an empty submission
     *   resolves to `true`.
     * - When `false` or omitted, the prompt displays `[y/N]` and an empty
     *   submission resolves to `false`.
     *
     * The single-letter responses are validated according to the selected
     * default:
     *
     * When the default is affirmative (`[Y/n]`):
     *
     * - `Y` explicitly accepts the confirmation.
     * - `y` is rejected and requires the user to enter `Y`.
     * - `n` rejects the confirmation.
     *
     * When the default is negative (`[y/N]`):
     *
     * - `N` explicitly rejects the confirmation.
     * - `n` is rejected and requires the user to enter `N`.
     * - `y` accepts the confirmation.
     *
     * Full-word responses, `Yes` and `No`, are accepted regardless of
     * letter casing in either configuration.
     *
     * Leading and trailing whitespace is ignored when validating and
     * interpreting the response.
     *
     * Invalid responses are rejected through the input capture validation
     * callback, allowing the user to try again.
     *
     * ---------------------------------------------------------------------
     * 🔷 INPUT CAPTURE
     * ---------------------------------------------------------------------
     *
     * Input is captured using the terminal's STDIN capture system.
     *
     * Escape input is configured to be ignored, so pressing Escape does not
     * cancel or reset the confirmation.
     *
     * When `options.timeoutAfter` is provided, it is forwarded to the input
     * capture system to limit the interaction's duration.
     *
     * A cancelled or timed-out capture resolves to `null`.
     *
     * ---------------------------------------------------------------------
     * 🔷 TERMINAL ENTRY MANAGEMENT
     * ---------------------------------------------------------------------
     *
     * When `options.entry` contains an existing {@link TerminalCell}, that
     * entry is reused. Its template is replaced with the confirmation
     * prompt, and its `input` parameter is initialized to an empty string.
     *
     * The supplied entry remains externally owned and is not finalized by
     * this operation.
     *
     * When no existing entry is supplied, a new entry is created through
     * the shared interaction core.
     *
     * The resulting entry is updated after capture:
     *
     * - A cancelled or timed-out interaction clears the input parameter.
     * - An affirmative response displays the styled `Yes` result.
     * - A negative response displays the styled `No` result.
     *
     * Entries created by this operation are finalized in a `finally` block,
     * ensuring their lifecycle is completed even if input capture or
     * response processing fails.
     *
     * ---------------------------------------------------------------------
     * 🔷 RETURN VALUE
     * ---------------------------------------------------------------------
     *
     * Resolves to:
     *
     * - `true` when the user accepts the confirmation.
     * - `false` when the user rejects the confirmation.
     * - `null` when input capture is cancelled or times out.
     *
     * An empty submission is not cancellation. It resolves to the
     * configured default response.
     *
     * @param message - The non-empty message describing the action requiring
     * confirmation.
     *
     * @param options - Optional configuration controlling the default
     * response, terminal entry, and input capture timeout.
     *
     * @returns A promise resolving to the confirmation result.
     *
     * @throws {TypeError}
     * Thrown when `message` is not a string.
     *
     * @throws {SyntaxError}
     * Thrown when `message` is empty or contains only whitespace.
     *
     * @since 1.0.4
     */
    async confirmInline(message: string, options?: TerminalConfirmInlineOptions): Promise<boolean | null> {
        if (typeof message !== 'string') {
            throw new TypeError(`Expected \`message\` to be a string, received \`${typeof message}\``);
        }

        if (message.trim().length === 0) {
            throw new SyntaxError(`Expected \`message\` to be a non-empty string`);
        }

        const defaultYes = options?.default === true;
        const choiceLabels = Object.freeze({
            yes: {
                value: defaultYes ? 'Y' : 'y',
                get styled() {
                    return consoleStyler.color(this.value, 'bright-green');
                }
            },
            no: {
                value: defaultYes ? 'n' : 'N',
                get styled() {
                    return consoleStyler.color(this.value, 'bright-red');
                }
            }
        });

        const isExternalEntry = options?.entry instanceof TerminalCell;
        const template = `${message} [${choiceLabels.yes.styled}/${choiceLabels.no.styled}]: ` + '${input}';
        const entry = await (() => {
            if (isExternalEntry) {
                const e = options.entry!;
                e.template = template;
                e.updateParams({ input: '' });
                return e;
            }

            return this.core.createEntry({
                template: template,
                params: { input: '' }
            });
        })();

        try {
            const answer = await terminalIO.input.capture(entry, {
                escapeBehavior: 'ignore',
                timeoutAfter: options?.timeoutAfter,
                onCustomValidation: (value, reject) => {
                    const input = value.trim();
                    if (input.length === 0) {
                        return;
                    }

                    if (input.toLowerCase() === 'yes' || input.toLowerCase() === 'no') {
                        return;
                    }

                    if (defaultYes) {
                        if (input === 'Y') {
                            return;
                        }

                        if (input === 'y') {
                            return reject(
                                `Please confirm your acceptance by typing '${choiceLabels.yes.styled}'.`
                            );
                        }

                        if (input === 'n') {
                            return;
                        }
                    } else {
                        if (input === 'N') {
                            return;
                        }

                        if (input === 'n') {
                            return reject(
                                `Please confirm your rejection by typing '${choiceLabels.no.styled}'.`
                            );
                        }

                        if (input === 'y') {
                            return;
                        }
                    }

                    reject(`Please enter '${choiceLabels.yes.value}' to accept or '${choiceLabels.no.value}' to reject.`);
                }
            });

            if (answer === null) {
                entry.updateParams({ input: '' });
                return null;
            }

            const normalized = answer.toLowerCase().trim();
            const accepted = normalized.length === 0
                ? defaultYes
                : normalized === 'y' || normalized === 'yes';

            entry.updateParams({
                input: accepted
                    ? consoleStyler.color('Yes', 'bright-green')
                    : consoleStyler.color('No', 'bright-red')
            });

            return accepted;
        } finally {
            if (!isExternalEntry) {
                entry.finalize();
            }
        }
    }

    /**
     * ---------------------------------------------------------------------
     * 🔷 CONFIRMATION ORCHESTRATION
     * ---------------------------------------------------------------------
     *
     * Creates a confirmation feature instance using the supplied interaction
     * core and delegates execution to its internal confirmation operation.
     *
     * This method serves as the feature's static orchestration entry point.
     * It does not implement confirmation validation, input capture, or
     * terminal entry management itself; those responsibilities belong to
     * the instance operation.
     *
     * @param core - The owning terminal's shared interaction core.
     *
     * @param message - The message describing the action requiring
     * confirmation.
     *
     * @param options - Optional confirmation configuration.
     *
     * @returns A promise resolving to the confirmation result.
     *
     * @since 1.0.4
     */
    static confirmInline(
        core: ZexiTerminalInteractionsCore,
        message: string, options?: TerminalConfirmInlineOptions
    ): Promise<boolean | null> {
        return new ConfirmInlineFeature(core).confirmInline(message, options);
    }
}