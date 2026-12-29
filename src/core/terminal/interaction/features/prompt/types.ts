import type TerminalCell from '../../../screen/tom/cells/terminal.cell';
import type { StdinCapturePrivacy, StdinEscapeBehavior, StdinCustomValidationHandler } from '../../../io';

/**
 * Configuration options for {@link Terminal.prompt}.
 *
 * These options control how the terminal collects and displays the user's
 * input. When no `entry` is provided, the prompt creates and manages its own
 * terminal entry using the supplied {@link message}. When an existing entry
 * is provided, the prompt uses that entry as the input display and expects
 * it to contain an `input` parameter.
 *
 * @example
 * ```ts
 * const port = await terminal.prompt({
 *     message: 'Enter the port number: ',
 *     onCustomValidation: (value, reject) => {
 *         const port = Number(value);
 *
 *         if (!Number.isInteger(port) || port < 0 || port > 65535) {
 *             reject('Please enter a valid port number between 0 and 65535.');
 *         }
 *     }
 * });
 * ```
 *
 * @example
 * Using an existing terminal entry:
 * ```ts
 * const entry = await terminal.createEntry({
 *     template: 'Port: ${input}',
 *     params: { input: '' }
 * });
 *
 * const port = await terminal.prompt({ entry });
 * ```
 *
 * @see {@link StdinCaptureOptions} for the underlying STDIN capture options.
 * @since 1.0.0
 */
export type TerminalPromptOptions = {
    /**
     * An existing terminal entry to use for displaying the prompt and the
     * captured input.
     *
     * When provided, the prompt does not create or finalize an entry of its
     * own. The entry must provide an `input` parameter because the captured
     * value is written to that parameter while the user types.
     *
     * When omitted, the prompt creates an entry using {@link message} and
     * automatically finalizes it when input capture ends.
     *
     * @since 1.0.0
     */
    entry?: TerminalCell;

    /**
     * The message displayed before the user's input.
     *
     * This option is used only when {@link entry} is not provided. The
     * resulting entry uses the following template:
     *
     * ```text
     * ${message}${input}
     * ```
     *
     * If omitted, no message is displayed before the input.
     *
     * @since 1.0.0
     */
    message?: string;

    /**
     * Controls how the user's input is displayed while it is being captured.
     *
     * - `visible` displays the entered text normally.
     * - `password` displays one `*` character for each entered character.
     * - `hidden` does not display the entered value at all.
     *
     * Regardless of the selected privacy mode, the actual value remains
     * available to the prompt and is returned when capture succeeds.
     *
     * @default "visible"
     * @since 1.0.0
     */
    privacy?: StdinCapturePrivacy;

    /**
     * Determines what happens when the user presses the Escape key.
     *
     * - `cancel` cancels the prompt and causes it to resolve with `null`.
     * - `reset` clears the current input and allows the user to start again.
     * - `ignore` does nothing and continues capturing the input.
     *
     * @default "cancel"
     * @since 1.0.0
     */
    escapeBehavior?: StdinEscapeBehavior;

    /**
     * The amount of time, in milliseconds, after which the prompt is
     * automatically cancelled due to inactivity.
     *
     * The timeout is reset whenever the user modifies the input. If this
     * option is omitted, the prompt has no timeout and can remain active
     * indefinitely.
     *
     * The value must be at least `1000` milliseconds. Supply a finite
     * duration; the current runtime range checks do not explicitly reject
     * `NaN`.
     *
     * @since 1.0.0
     */
    timeoutAfter?: number;

    /**
     * A callback used to validate the entered value when the user presses
     * Enter.
     *
     * The callback receives the current input value and a `reject` function.
     * Calling `reject()` marks the input as invalid and displays the supplied
     * validation message. The message is shown to the user before they can
     * continue entering input.
     *
     * The callback may perform asynchronous validation by returning a
     * `Promise`. While asynchronous validation is in progress, the prompt
     * temporarily displays a waiting message and prevents the input from
     * being submitted.
     *
     * If the callback throws or its returned promise rejects, the input is
     * treated as invalid and the error is presented as a validation failure.
     *
     * @example
     * ```ts
     * const email = await terminal.prompt({
     *     message: 'Email: ',
     *     onCustomValidation: (value, reject) => {
     *         if (!value.includes('@')) {
     *             reject('Please enter a valid email address.');
     *         }
     *     }
     * });
     * ```
     *
     * @example
     * Asynchronous validation:
     * ```ts
     * const username = await terminal.prompt({
     *     message: 'Username: ',
     *     onCustomValidation: async (value, reject) => {
     *         const available = await checkUsernameAvailability(value);
     *
     *         if (!available) {
     *             reject('That username is already taken.');
     *         }
     *     }
     * });
     * ```
     *
     * @since 1.0.0
     */
    onCustomValidation?: StdinCustomValidationHandler;
};