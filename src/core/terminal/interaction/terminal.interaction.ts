import ZexiTerminalInteractionsCore from "./core/interactions/terminal.interactions.core";
import type TerminalCell from "../screen/tom/cells/terminal.cell";
import type { ExcludeFirstArg } from "./core/selection/types";
import type { SelectionResult, TerminalConfirmOptions, TerminalSelectionOptions } from "./features";

import { ConfirmFeature, ConfirmInlineFeature, PromptFeature, SelectionFeature } from "./features";

type CreateEntryMethod = InstanceType<typeof ZexiTerminalInteractionsCore>['createEntry'];

class ZexiTerminalInteraction {
    readonly #_core: ZexiTerminalInteractionsCore;

    /**
     * Creates an interaction interface backed by the owning terminal's core.
     *
     * @param core - Core operations used to create and manage terminal entries.
     *
     * @internal
     * @since 1.0.0
     */
    constructor(core: ZexiTerminalInteractionsCore) {
        this.#_core = core;
    }

    /**
     * Creates a dynamic terminal entry.
     *
     * A dynamic entry provides a persistent, independently updatable region
     * of terminal output. Its content can be modified after creation through
     * the returned entry's public API.
     *
     * Unlike standard terminal logging methods, dynamic entries are intended
     * for output that changes over time, such as progress indicators, status
     * displays, and live terminal information.
     *
     * ---------------------------------------------------------------------
     * 🔷 INITIAL VALUE
     * ---------------------------------------------------------------------
     *
     * An entry can be initialized with either a direct string value or a
     * template with parameters.
     *
     * ```ts
     * const entry = await zexi.terminal.interactions.createEntry({
     *     value: 'Loading...'
     * });
     * ```
     *
     * Template-based entries allow individual values to be updated without
     * replacing the entire rendered output.
     *
     * ```ts
     * const entry = await zexi.terminal.interactions.createEntry({
     *     template: 'Progress: ${value}%',
     *     params: { value: 0 }
     * });
     * ```
     *
     * ---------------------------------------------------------------------
     * 🔷 LOGGING
     * ---------------------------------------------------------------------
     *
     * Entry creation does not emit a log event by default.
     *
     * The initial rendered value can optionally be logged by supplying
     * logging options as the second argument.
     *
     * ```ts
     * const entry = await zexi.terminal.interactions.createEntry(
     *     { value: 'Server started.' },
     *     { log: true, level: 'info' }
     * );
     * ```
     *
     * Individual updates can also opt into logging independently through
     * the entry's update methods.
     *
     * ---------------------------------------------------------------------
     * 🔷 LIFECYCLE
     * ---------------------------------------------------------------------
     *
     * The returned entry remains available for subsequent updates:
     *
     * ```ts
     * entry.update('Download complete.');
     * ```
     *
     * Template parameters can be updated independently:
     *
     * ```ts
     * entry.updateParams({ value: 50 });
     * ```
     *
     * An entry can be permanently finalized once its output is complete.
     *
     * ---------------------------------------------------------------------
     * 🔷 ERROR HANDLING
     * ---------------------------------------------------------------------
     *
     * The returned promise rejects if the entry cannot be created. This
     * includes failures encountered while preparing the terminal screen or
     * executing the entry creation operation.
     *
     * Callers should handle the promise accordingly:
     *
     * ```ts
     * try {
     *     const entry = await zexi.terminal.interactions.createEntry({
     *         value: 'Starting...'
     *     });
     * } catch (error) {
     *     console.error('Unable to create terminal entry:', error);
     * }
     * ```
     *
     * @param args - Arguments forwarded to the terminal entry creation
     *     operation. Accepts the entry configuration and optional initial
     *     logging options.
     * @returns A promise resolving to the created terminal entry.
     * @throws Rejects the returned promise if the entry cannot be created.
     *
     * @since 1.0.0
     */
    createEntry(...args: Parameters<CreateEntryMethod>): Promise<TerminalCell> {
        return this.#_core.createEntry(...args);
    }

    /**
     * Prompts the user for interactive terminal input and resolves with the
     * captured value.
     *
     * The prompt creates or reuses a {@link TerminalCell} to display the
     * interaction and collects the user's input through the terminal.
     *
     * ---------------------------------------------------------------------
     * 🔷 TERMINAL ENTRY
     * ---------------------------------------------------------------------
     *
     * When no `entry` is provided, `prompt()` creates a new terminal entry
     * using the following template:
     *
     * ```text
     * {message}{input}
     * ```
     *
     * The `${input}` parameter is updated as the user types. Once the prompt
     * completes, the entry created by this method is automatically finalized.
     *
     * When an existing {@link TerminalCell} is supplied through `entry`, that
     * entry is reused instead. If its template does not contain an `${input}`
     * parameter, `prompt()` automatically appends one, adding a separating
     * space when necessary.
     *
     * The supplied entry is **not** finalized by `prompt()`, allowing the
     * caller to update or finalize it after the prompt completes.
     *
     * ---------------------------------------------------------------------
     * 🔷 RETURN VALUE
     * ---------------------------------------------------------------------
     *
     * The returned promise resolves to the exact string entered by the user,
     * or `null` when the prompt is cancelled or times out.
     *
     * An empty string is a valid result and is distinct from cancellation:
     *
     * - A string, including `''`, means the user submitted the input.
     * - `null` means the prompt was cancelled or timed out.
     *
     * ```ts
     * const value = await zexi.terminal.interactions.prompt({
     *     message: 'Enter something: '
     * });
     *
     * if (value === null) {
     *     zexi.terminal.info('Prompt cancelled.');
     * } else if (value === '') {
     *     zexi.terminal.info('The user submitted an empty value.');
     * } else {
     *     zexi.terminal.info(`You entered: ${value}`);
     * }
     * ```
     *
     * ---------------------------------------------------------------------
     * 🔷 INPUT PRIVACY
     * ---------------------------------------------------------------------
     *
     * The `privacy` option controls how the captured value is displayed while
     * the user is typing. It does not alter the value returned by the prompt.
     *
     * The supported privacy modes are:
     *
     * - `visible` — display the entered value normally.
     * - `password` — display one `*` character for each entered character.
     * - `hidden` — do not display the entered value.
     *
     * The default privacy mode is `visible`.
     *
     * ```ts
     * const password = await zexi.terminal.interactions.prompt({
     *     message: 'Password: ',
     *     privacy: 'password'
     * });
     * ```
     *
     * With `password` privacy, the terminal displays `*` characters while
     * the actual password remains available through the returned value.
     *
     * ---------------------------------------------------------------------
     * 🔷 ESCAPE BEHAVIOR
     * ---------------------------------------------------------------------
     *
     * The `escapeBehavior` option determines what happens when the user
     * presses the Escape key.
     *
     * The supported behaviors are:
     *
     * - `cancel` — cancel the prompt and resolve with `null`.
     * - `reset` — clear the current input and continue prompting.
     * - `ignore` — ignore the Escape key.
     *
     * The default behavior is `cancel`.
     *
     * ```ts
     * const value = await zexi.terminal.interactions.prompt({
     *     message: 'Enter a value: ',
     *     escapeBehavior: 'reset'
     * });
     * ```
     *
     * Pressing `Ctrl+C` is independent of `escapeBehavior`. `Ctrl+C` always
     * cancels the prompt because it represents termination of the current
     * terminal operation.
     *
     * ---------------------------------------------------------------------
     * 🔷 INPUT VALIDATION
     * ---------------------------------------------------------------------
     *
     * Custom validation can be performed through `onCustomValidation`.
     *
     * The callback is invoked when the user presses Enter and receives the
     * complete input value along with a `reject` callback. Calling `reject()`
     * marks the value as invalid and displays the supplied message to the user.
     *
     * ```ts
     * const port = await zexi.terminal.interactions.prompt({
     *     message: 'Enter a port number: ',
     *     onCustomValidation: (value, reject) => {
     *         if (value.length === 0) {
     *             return reject('Port number cannot be empty.');
     *         }
     *
     *         const number = Number(value);
     *
     *         if (!Number.isInteger(number) || number < 0 || number > 65535) {
     *             return reject(
     *                 'Please enter a valid port number between 0 and 65535.'
     *             );
     *         }
     *     }
     * });
     * ```
     *
     * When validation fails, the input is cleared and the validation message
     * is displayed before the user is allowed to enter another value.
     *
     * The validation callback may be asynchronous. This is useful when
     * validation requires an external operation such as checking whether a
     * username exists, querying a service, or performing another asynchronous
     * operation.
     *
     * ```ts
     * const username = await zexi.terminal.interactions.prompt({
     *     message: 'Username: ',
     *     onCustomValidation: async (value, reject) => {
     *         if (value.length < 3) {
     *             return reject(
     *                 'Username must contain at least 3 characters.'
     *             );
     *         }
     *
     *         const available = await checkUsernameAvailability(value);
     *
     *         if (!available) {
     *             reject('That username is already taken.');
     *         }
     *     }
     * });
     * ```
     *
     * While asynchronous validation is running, further input is temporarily
     * disabled and the prompt displays `Please wait...`.
     *
     * ---------------------------------------------------------------------
     * 🔷 TIMEOUT
     * ---------------------------------------------------------------------
     *
     * The `timeoutAfter` option can be used to automatically cancel the prompt
     * after a period of user inactivity.
     *
     * ```ts
     * const value = await zexi.terminal.interactions.prompt({
     *     message: 'Enter your name: ',
     *     timeoutAfter: 30_000
     * });
     *
     * if (value === null) {
     *     zexi.terminal.info('The prompt timed out.');
     * }
     * ```
     *
     * The timeout is reset whenever the user modifies the input. Therefore,
     * `timeoutAfter` represents the maximum period of inactivity rather than
     * a fixed maximum duration for the entire prompt.
     *
     * The timeout must be at least `1000` milliseconds.
     *
     * If `timeoutAfter` is not specified, the prompt has **no timeout** and
     * waits indefinitely until the user submits or cancels it.
     *
     * ---------------------------------------------------------------------
     * 🔷 REUSING AN EXISTING ENTRY
     * ---------------------------------------------------------------------
     *
     * An existing terminal entry can be supplied when the caller needs
     * complete control over the entry after the prompt completes.
     *
     * The entry's template does not need to define an `input` parameter
     * beforehand. If `${input}` is missing, `prompt()` automatically appends
     * it to the template, adding a space before it when the existing template
     * does not already end with one.
     *
     * The input parameter is initialized to an empty string and updated as
     * the user types.
     *
     * ```ts
     * const entry = await zexi.terminal.interactions.createEntry({
     *     template: 'Enter a port number:',
     *     params: {}
     * });
     *
     * const value = await zexi.terminal.interactions.prompt({
     *     entry,
     *     escapeBehavior: 'cancel'
     * });
     *
     * if (value === null) {
     *     entry.update('[Skipped] Port number');
     * } else {
     *     entry.update(
     *         `Your application will listen on port ${value}.`
     *     );
     * }
     * ```
     *
     * When an existing entry is supplied, `prompt()` does not finalize it.
     * The caller remains responsible for updating and/or finalizing the entry.
     *
     * ---------------------------------------------------------------------
     * 🔷 MULTI-STEP PROMPTS
     * ---------------------------------------------------------------------
     *
     * Multiple prompts can be composed naturally by checking for `null`
     * after each prompt.
     *
     * ```ts
     * const email = await zexi.terminal.interactions.prompt({
     *     message: 'Email address: ',
     *     onCustomValidation: (value, reject) => {
     *         if (value.length === 0) {
     *             return reject('Email address cannot be empty.');
     *         }
     *
     *         if (!/^[^@]+@[^@]+\.[^@]+$/.test(value)) {
     *             return reject('Please enter a valid email address.');
     *         }
     *     }
     * });
     *
     * if (email === null) {
     *     return;
     * }
     *
     * const password = await zexi.terminal.interactions.prompt({
     *     message: 'Password: ',
     *     privacy: 'password',
     *     onCustomValidation: (value, reject) => {
     *         if (value.length < 8) {
     *             return reject(
     *                 'Password must contain at least 8 characters.'
     *             );
     *         }
     *     }
     * });
     *
     * if (password === null) {
     *     return;
     * }
     *
     * // Both values were successfully collected.
     * ```
     *
     * ---------------------------------------------------------------------
     * 🔷 PARAMETERS
     * ---------------------------------------------------------------------
     *
     * @param prompt
     * Optional configuration controlling how the prompt is displayed and how
     * input is captured.
     *
     * @param prompt.entry
     * An existing {@link TerminalCell} to use for displaying the prompt.
     *
     * If the entry's template does not contain an `${input}` parameter,
     * `prompt()` automatically appends one, adding a separating space when
     * necessary.
     *
     * The input parameter is initialized to an empty string and updated as
     * the user types.
     *
     * The supplied entry is not finalized automatically.
     *
     * If omitted, a new entry is created automatically using `message` and an
     * `${input}` parameter.
     *
     * @param prompt.message
     * The message displayed before the captured input.
     *
     * This option is ignored when `entry` is supplied because the existing
     * entry controls its own presentation, except when its template is missing
     * and needs to be initialized.
     *
     * @param prompt.privacy
     * Controls how the user's input is displayed while it is being captured.
     *
     * Defaults to `visible`.
     *
     * @param prompt.escapeBehavior
     * Determines how the Escape key is handled.
     *
     * Defaults to `cancel`.
     *
     * @param prompt.timeoutAfter
     * The maximum period of inactivity, in milliseconds, before the prompt is
     * automatically cancelled.
     *
     * The value must be at least `1000` milliseconds.
     *
     * When specified, the timeout is reset whenever the user modifies the
     * input. If omitted, the prompt has no timeout and waits indefinitely.
     *
     * When the timeout expires, the prompt resolves with `null`.
     *
     * @param prompt.onCustomValidation
     * Optional synchronous or asynchronous callback used to validate the
     * complete input when the user presses Enter.
     *
     * The callback receives the current input value and a `reject` callback.
     * Calling `reject()` marks the input as invalid and displays the supplied
     * message to the user.
     *
     * If the callback returns a promise, the prompt waits for the asynchronous
     * validation to complete before deciding whether the input is valid.
     *
     * ---------------------------------------------------------------------
     * 🔷 ERRORS
     * ---------------------------------------------------------------------
     *
     * @throws {TypeError}
     * Thrown when an invalid prompt configuration is supplied.
     *
     * @returns
     * A promise that resolves to the captured input string, or `null` when the
     * prompt is cancelled or times out.
     *
     * @example
     * const value = await zexi.terminal.interactions.prompt({
     *     message: 'Enter a value: '
     * });
     *
     * if (value !== null) {
     *     zexi.terminal.info(`You entered: ${value}`);
     * }
     *
     * @since 1.0.0
     */
    prompt(...args: ExcludeFirstArg<typeof PromptFeature['prompt']>): Promise<string | null> {
        return PromptFeature.prompt(this.#_core, ...args);
    }

    /**
     * Prompts the user to confirm or reject an action through interactive
     * terminal input.
     *
     * The confirmation uses a conventional `[Y/n]` or `[y/N]` prompt depending
     * on the configured default action. The capitalized choice represents the
     * default action and is intentionally case-sensitive to require a
     * deliberate key press.
     *
     * ---------------------------------------------------------------------
     * 🔷 BEHAVIOR
     * ---------------------------------------------------------------------
     *
     * When `options.default` is `true`, the prompt uses `[Y/n]`:
     *
     * - Pressing `Enter` accepts the confirmation.
     * - Typing `Y` explicitly accepts the confirmation.
     * - Typing `y` asks the user to explicitly type `Y`.
     * - Typing `Yes` in any letter case accepts the confirmation.
     * - Typing `n` rejects the confirmation.
     * - Typing `N` explicitly rejects the confirmation.
     * - Typing `No` in any letter case rejects the confirmation.
     * - Any other value is rejected and the user is asked to enter `Y` or `N`.
     *
     * When `options.default` is `false` or omitted, the prompt uses `[y/N]`:
     *
     * - Pressing `Enter` rejects the confirmation.
     * - Typing `N` explicitly rejects the confirmation.
     * - Typing `n` asks the user to explicitly type `N`.
     * - Typing `No` in any letter case rejects the confirmation.
     * - Typing `y` accepts the confirmation.
     * - Typing `Y` explicitly accepts the confirmation.
     * - Typing `Yes` in any letter case accepts the confirmation.
     * - Any other value is rejected and the user is asked to enter `Y` or `N`.
     *
     * The capitalized single-letter choice is intentional. Because it
     * normally requires the user to hold `Shift`, it provides an explicit
     * and deliberate confirmation of the default action rather than an
     * accidental key press.
     *
     * ---------------------------------------------------------------------
     * 🔷 CANCELLATION
     * ---------------------------------------------------------------------
     *
     * The user can cancel the confirmation at any time by pressing `Ctrl+C`.
     *
     * Cancellation is distinct from rejection:
     *
     * - `true` means the user accepted the action.
     * - `false` means the user rejected the action or selected the
     *   non-default action.
     * - `null` means the confirmation was cancelled or timed out.
     *
     * ---------------------------------------------------------------------
     * 🔷 TIMEOUT
     * ---------------------------------------------------------------------
     *
     * The `timeoutAfter` option can be used to automatically cancel the
     * confirmation if the user does not provide a valid response within the
     * specified duration.
     *
     * The timeout must be at least `1000` milliseconds.
     *
     * If no timeout is specified, the confirmation remains active indefinitely
     * until the user accepts, rejects, or cancels it.
     *
     * ---------------------------------------------------------------------
     * 🔷 TERMINAL ENTRY
     * ---------------------------------------------------------------------
     *
     * When an existing {@link TerminalCell} is supplied through `options.entry`,
     * that entry is reused to display the confirmation.
     *
     * Its template is replaced with the confirmation message and the
     * corresponding `[Y/n]` or `[y/N]` choices. An `input` parameter is
     * initialized and updated as the user responds.
     *
     * The supplied entry is not finalized automatically, allowing the caller
     * to update or finalize it after the confirmation completes.
     *
     * When no entry is provided, a new terminal entry is created automatically
     * and finalized after the confirmation completes.
     *
     * ---------------------------------------------------------------------
     * 🔷 RETURN VALUE
     * ---------------------------------------------------------------------
     *
     * The returned promise resolves to:
     *
     * - `true` when the user accepts the confirmation.
     * - `false` when the user rejects the confirmation.
     * - `null` when the user cancels the confirmation or when it times out.
     *
     * ---------------------------------------------------------------------
     * 🔷 PARAMETERS
     * ---------------------------------------------------------------------
     *
     * @param message
     * The message describing the action that requires confirmation.
     *
     * The message must be a non-empty string. Leading and trailing whitespace
     * is ignored when determining whether the message contains any content.
     *
     * @param options
     * Optional configuration controlling the confirmation behavior and
     * presentation.
     *
     * @param options.default
     * Determines the default action when the user presses `Enter`.
     *
     * - `true` makes acceptance the default and displays `[Y/n]`.
     * - `false` makes rejection the default and displays `[y/N]`.
     *
     * Defaults to `false`.
     *
     * @param options.timeoutAfter
     * The maximum period of inactivity, in milliseconds, before the
     * confirmation is automatically cancelled.
     *
     * The value must be at least `1000` milliseconds.
     *
     * If omitted, the confirmation has no timeout and waits indefinitely.
     *
     * When the timeout expires, the confirmation resolves with `null`.
     *
     * @param options.entry
     * An existing {@link TerminalCell} to use for displaying the confirmation.
     *
     * Its template is replaced with the confirmation message and the
     * corresponding choice indicators. The `input` parameter is initialized
     * and updated as the user responds.
     *
     * The supplied entry is not finalized automatically.
     *
     * If omitted, a new entry is created automatically and finalized when
     * the confirmation completes.
     *
     * ---------------------------------------------------------------------
     * 🔷 EXAMPLES
     * ---------------------------------------------------------------------
     *
     * @example
     * // Ask the user to confirm an operation.
     * const confirmed = await zexi.terminal.interactions.confirmInline(
     *     'Continue with the operation?'
     * );
     *
     * if (confirmed === null) {
     *     return;
     * }
     *
     * if (confirmed) {
     *     await performOperation();
     * }
     *
     * @example
     * // Make acceptance the default action.
     * //
     * // Displays:
     * // Continue with the installation? [Y/n]:
     * //
     * // Pressing Enter accepts the operation.
     * const confirmed = await zexi.terminal.interactions.confirmInline(
     *     'Continue with the installation?',
     *     { default: true }
     * );
     *
     * if (confirmed === null) {
     *     return;
     * }
     *
     * if (confirmed) {
     *     await install();
     * }
     *
     * @example
     * // Make rejection the default action.
     * //
     * // Displays:
     * // Delete all generated files? [y/N]:
     * //
     * // Pressing Enter rejects the operation.
     * const confirmed = await zexi.terminal.interactions.confirmInline(
     *     'Delete all generated files?',
     *     { default: false }
     * );
     *
     * if (confirmed === true) {
     *     await deleteGeneratedFiles();
     * }
     *
     * @example
     * // Automatically cancel the confirmation after 30 seconds.
     * const confirmed = await zexi.terminal.interactions.confirmInline(
     *     'Continue with the operation?',
     *     {
     *         default: true,
     *         timeoutAfter: 30_000
     *     }
     * );
     *
     * if (confirmed === null) {
     *     return;
     * }
     *
     * @example
     * ```ts
     * // Reuse an existing terminal entry.
     * //
     * // The entry's template is replaced with the confirmation prompt.
     * const entry = await zexi.terminal.interactions.createEntry({
     *     template: 'Preparing confirmation...',
     *     params: {}
     * });
     *
     * const confirmed = await zexi.terminal.interactions.confirmInline(
     *     'Enable automatic updates?',
     *     {
     *         default: true,
     *         entry
     *     }
     * );
     *
     * if (confirmed === null) {
     *     entry.update('[Skipped] Automatic updates');
     * } else if (confirmed) {
     *     entry.update('Automatic updates enabled.');
     * } else {
     *     entry.update('Automatic updates disabled.');
     * }
     * ```
     *
     * ---------------------------------------------------------------------
     * 🔷 ERRORS
     * ---------------------------------------------------------------------
     *
     * @throws {TypeError}
     * Thrown when `message` is not a string.
     *
     * @throws {SyntaxError}
     * Thrown when `message` is an empty or whitespace-only string.
     *
     * @returns
     * A promise that resolves to `true` when the user accepts, `false` when
     * the user rejects, or `null` when the confirmation is cancelled or
     * times out.
     *
     * @since 1.0.0
     */
    confirmInline(...args: ExcludeFirstArg<typeof ConfirmInlineFeature['confirmInline']>): Promise<boolean | null> {
        return ConfirmInlineFeature.confirmInline(this.#_core, ...args);
    }

    /**
     * Prompts the user to confirm or cancel an action with two interactive choices.
     *
     * The message appears above the choices. The Left and Right arrow keys
     * move the highlight, Space toggles the highlighted choice's selection,
     * and Enter submits the selected choice. If no choice is selected, Enter
     * submits the highlighted choice.
     *
     * ---------------------------------------------------------------------
     * 🔷 CHOICE ORDER AND LABELS
     * ---------------------------------------------------------------------
     *
     * The cancel choice appears first and is highlighted initially. Its
     * default label is `No`. The confirm choice appears second with the
     * default label `Yes`.
     *
     * Labels can be supplied as strings or records containing a `label`
     * property. They must be non-blank and distinct after trimming.
     *
     * `options.choices.default` determines the result of a soft cancellation
     * when Escape cancellation is enabled. `options.choices.highlight`
     * independently controls the initial highlight, which defaults to cancel.
     *
     * ---------------------------------------------------------------------
     * 🔷 RETURN VALUE
     * ---------------------------------------------------------------------
     *
     * The returned promise resolves to
     *
     * - `true` when the user submits the confirm choice.
     * - `false` when the user submits the cancel choice.
     * - The configured default action when Escape produces a soft
     *   cancellation. The default action is `cancel`, which resolves to
     *   `false`.
     * - `null` when the user presses Ctrl+C.
     *
     * ---------------------------------------------------------------------
     * 🔷 ESCAPE AND TIMEOUT
     * ---------------------------------------------------------------------
     *
     * Escape is ignored by default. Set `escapeBehavior` to `cancel` to
     * resolve with the configured default action when Escape is pressed.
     * With `choices.default: 'confirm'`, Escape resolves to `true`. Ctrl+C
     * cancels the interaction with `null` in either mode.
     *
     * A positive `timeoutAfter` limits the interaction duration after the
     * terminal session is acquired. When the timeout expires, the promise
     * rejects with an `Error`. A value of `0` disables the timeout.
     *
     * ---------------------------------------------------------------------
     * 🔷 TERMINAL ENTRY
     * ---------------------------------------------------------------------
     *
     * When `options.entry` is supplied, its template and content are updated
     * for the confirmation. The caller remains responsible for finalizing
     * that entry.
     *
     * When omitted, the interaction creates an entry and finalizes it when
     * a submission, cancellation, or timeout is displayed.
     *
     * ---------------------------------------------------------------------
     * 🔷 FORMATTING
     * ---------------------------------------------------------------------
     *
     * Confirmation uses white text on a bright black background for normal
     * choices and black text on a bright cyan background for the highlighted
     * choice. The selection feature supplies the selected format.
     *
     * A supplied normal or highlighted format replaces the corresponding
     * confirmation format. Omitted properties in that format use the
     * selection feature's defaults.
     *
     * ---------------------------------------------------------------------
     * 🔷 PARAMETERS
     * ---------------------------------------------------------------------
     *
     * @param message
     * Non-blank message describing the action to confirm. The message is
     * displayed as supplied.
     *
     * @param options
     * Optional configuration for the entry, input behavior, labels, formatting,
     * and timeout.
     *
     * @param options.entry
     * Existing {@link TerminalCell} to reuse. The caller retains ownership.
     *
     * @param options.timeoutAfter
     * Non-negative integer duration in milliseconds. Defaults to `0`, which
     * disables the timeout. Expiration rejects the promise with an
     * {@link Error}.
     *
     * @param options.escapeBehavior
     * Use `ignore` to leave the confirmation active on Escape or `cancel` to
     * resolve with the default action. Defaults to `ignore`.
     *
     * @param options.choices
     * Configuration for the two choice labels and the soft-cancellation action.
     *
     * @param options.choices.default
     * Action returned on soft cancellation. Accepts `confirm` or `cancel`.
     * Defaults to `cancel`.
     *
     * @param options.choices.highlight
     * Initially highlighted choice, either `confirm` or `cancel`.
     * Defaults to `cancel`.
     *
     * @param options.choices.confirm
     * Affirmative label as a string or a record with a `label` property.
     * Defaults to `Yes`.
     *
     * @param options.choices.cancel
     * Cancel label as a string or a record with a `label` property.
     * Defaults to `No`.
     *
     * @param options.format
     * Optional formatting overrides for normal and highlighted choices.
     * Selected formatting uses the selection feature's default.
     *
     * @param options.format.normal
     * Format for a choice that is neither highlighted nor selected.
     *
     * @param options.format.highlighted
     * Format for the highlighted choice when it is not selected.
     *
     * ---------------------------------------------------------------------
     * 🔷 ERRORS
     * ---------------------------------------------------------------------
     *
     * @throws {TypeError}
     * The returned promise rejects if the message or a supplied option has
     * an invalid type or unsupported value.
     *
     * @throws {RangeError}
     * The returned promise rejects if the message, a label, or the default
     * action is blank, the labels are duplicated after trimming, or the
     * timeout is negative.
     *
     * @throws {Error}
     * The returned promise rejects if the selection cannot start or the
     * configured timeout expires.
     *
     * ---------------------------------------------------------------------
     * 🔷 EXAMPLES
     * ---------------------------------------------------------------------
     *
     * @example
     * const confirmed = await zexi.terminal.interactions.confirm(
     *     'Continue with the operation?'
     * );
     *
     * if (confirmed === true) {
     *     await performOperation();
     * }
     *
     * @example
     * // Customize the labels.
     * const confirmed = await zexi.terminal.interactions.confirm(
     *     'Install the package?',
     *     { choices: { confirm: 'Install', cancel: 'Go back' } }
     * );
     *
     * @example
     * // Escape resolves to false. Ctrl+C resolves to null.
     * const confirmed = await zexi.terminal.interactions.confirm(
     *     'Enable automatic updates?',
     *     {
     *         escapeBehavior: 'cancel',
     *         choices: { default: 'cancel' }
     *     }
     * );
     *
     * @example
     * // Handle timeout or startup failure.
     * try {
     *     const confirmed = await zexi.terminal.interactions.confirm(
     *         'Continue with the operation?',
     *         { timeoutAfter: 30_000 }
     *     );
     * } catch (error) {
     *     zexi.terminal.warn('The confirmation could not be completed.');
     * }
     *
     * @since 1.0.4
     */
    confirm(message: string, options?: TerminalConfirmOptions): Promise<boolean | null> {
        return ConfirmFeature.confirm(this.#_core, message, options);
    }

    /**
     * Prompts the user to make a selection from a list of interactive terminal choices.
     *
     * The selection displays the supplied message above the available choices.
     * The user can navigate between choices, select or deselect them, and submit
     * the resulting selection.
     *
     * ---------------------------------------------------------------------
     * 🔷 CHOICE NAVIGATION AND SELECTION
     * ---------------------------------------------------------------------
     *
     * Choices are displayed in the order in which they are supplied. Their
     * arrangement and navigation keys are determined by `options.alignment`:
     *
     * - `vertical` — navigate using the Up and Down arrow keys.
     * - `horizontal` — navigate using the Left and Right arrow keys.
     *
     * The `options.behavior` setting determines how choices are selected:
     *
     * - `single` — selecting a choice replaces the previously selected choice.
     * - `multi` — each choice can be selected or deselected independently.
     *
     * Highlighting and selection are independent states. Navigating between
     * choices changes the highlighted choice without changing the current
     * selection.
     *
     * Pressing Space toggles the highlighted choice's selected state.
     *
     * Pressing Enter submits the explicitly selected choices. If no choices
     * have been selected, the currently highlighted choice is submitted
     * instead.
     *
     * ---------------------------------------------------------------------
     * 🔷 DEFAULT CHOICE
     * ---------------------------------------------------------------------
     *
     * A choice can be marked as the initial highlighted choice using
     * `isDefault`. At most one choice may be marked this way.
     *
     * When no default choice is specified, the first choice is highlighted
     * when the interaction begins.
     *
     * The default choice is highlighted but is not automatically selected.
     * If the user submits without explicitly selecting a choice, the
     * highlighted choice is used as the result.
     *
     * ---------------------------------------------------------------------
     * 🔷 RETURN VALUE
     * ---------------------------------------------------------------------
     *
     * The returned promise resolves to a {@link SelectionResult} describing
     * the outcome of the interaction.
     *
     * A successful submission resolves with:
     *
     * - `status: 'success'`
     * - `selected`, containing the identifiers and labels of the submitted
     *   choices in their original navigation order.
     *
     * A user cancellation resolves with:
     *
     * - `status: 'cancelled'`
     * - `type`, identifying the cancellation source.
     *
     * Cancellation is distinct from submission. A successful result always
     * contains at least one choice, including when no choice was explicitly
     * selected before submission.
     *
     * ---------------------------------------------------------------------
     * 🔷 CANCELLATION
     * ---------------------------------------------------------------------
     *
     * The `options.escapeBehavior` setting determines how Escape is handled:
     *
     * - `cancel` — cancels the interaction and resolves with a soft
     *   cancellation result.
     * - `ignore` — ignores Escape and keeps the selection active.
     *
     * Pressing `Ctrl+C` always cancels the interaction and resolves with a
     * hard cancellation result, regardless of the Escape behavior.
     *
     * ---------------------------------------------------------------------
     * 🔷 TIMEOUT
     * ---------------------------------------------------------------------
     *
     * The `options.timeoutAfter` setting specifies the maximum interaction
     * duration in milliseconds.
     *
     * The timeout begins after the terminal session has been acquired, when
     * the user can begin interacting with the choices. It is not reset by
     * subsequent keyboard input.
     *
     * A value of `0` disables the timeout. When a positive timeout expires,
     * the returned promise rejects with an {@link Error}.
     *
     * Timeout expiration is not treated as user cancellation and does not
     * resolve with a cancellation result.
     *
     * ---------------------------------------------------------------------
     * 🔷 TERMINAL ENTRY
     * ---------------------------------------------------------------------
     *
     * An existing {@link TerminalCell} can be supplied through `options.entry`.
     * When provided, the feature reuses the entry to display the selection
     * message, choices, and final result.
     *
     * The supplied entry is updated throughout the interaction but remains
     * owned by the caller. The feature does not finalize it, allowing the
     * caller to continue updating or finalize it after the selection completes.
     *
     * When no entry is supplied, the feature creates its own entry. That entry
     * is finalized when the interaction completes through submission or
     * cancellation. Timeout handling also finalizes the internally created
     * entry when displaying the timeout result.
     *
     * ---------------------------------------------------------------------
     * 🔷 FORMATTING
     * ---------------------------------------------------------------------
     *
     * The `options.format` setting controls the appearance of choices in
     * their normal, highlighted, and selected states.
     *
     * Each state can independently override its foreground color, background
     * color, and text style. Properties omitted from a state retain that
     * state's default formatting.
     *
     * Selected formatting takes precedence over highlighted formatting when
     * a choice is both selected and highlighted.
     *
     * ---------------------------------------------------------------------
     * 🔷 PARAMETERS
     * ---------------------------------------------------------------------
     *
     * @param options
     * Configuration describing the message, available choices, navigation,
     * selection behavior, presentation, and interaction lifecycle.
     *
     * @param options.entry
     * Existing {@link TerminalCell} to use for displaying the selection.
     *
     * The feature replaces its template and updates its parameters and final
     * output. The supplied entry remains owned by the caller and is not
     * finalized automatically.
     *
     * If omitted, the feature creates and manages its own entry.
     *
     * @param options.message
     * Non-empty message displayed above the available choices.
     *
     * @param options.choices
     * Choices presented to the user in navigation order.
     *
     * At least two choices are required. Each choice can be supplied as a
     * string or as a {@link TerminalSelectionChoice} record.
     *
     * Labels must be non-empty and unique after trimming. Explicit identifiers
     * must be non-empty and unique within the selection. Identifiers omitted
     * from choice records are generated automatically.
     *
     * @param options.alignment
     * Layout and navigation direction for the choices.
     *
     * Accepts `vertical` or `horizontal`. Defaults to `vertical`.
     *
     * @param options.behavior
     * Determines whether choices can be selected individually or as a group.
     *
     * Accepts `single` or `multi`. Defaults to `single`.
     *
     * @param options.escapeBehavior
     * Determines whether pressing Escape cancels the interaction or is ignored.
     *
     * Accepts `cancel` or `ignore`. Defaults to `cancel`.
     *
     * @param options.timeoutAfter
     * Non-negative integer timeout in milliseconds, measured from the point
     * at which the terminal session has been acquired.
     *
     * A value of `0` disables the timeout. Defaults to `0`.
     *
     * When the timeout expires, the returned promise rejects with an
     * {@link Error}.
     *
     * @param options.format
     * Optional formatting overrides for normal, highlighted, and selected
     * choices.
     *
     * Omitted formatting properties retain their respective state defaults.
     *
     * ---------------------------------------------------------------------
     * 🔷 ERRORS
     * ---------------------------------------------------------------------
     *
     * @throws {TypeError}
     * Thrown when the supplied options, message, choices, or formatting
     * configuration has an invalid type or value.
     *
     * @throws {SyntaxError}
     * Thrown when the message or a choice label is empty or contains only
     * whitespace, or when choice labels or identifiers are duplicated.
     *
     * @throws {RangeError}
     * Thrown when `timeoutAfter` is not a non-negative integer.
     *
     * @throws {Error}
     * The returned promise rejects when terminal session acquisition fails
     * or when a configured timeout expires.
     *
     * ---------------------------------------------------------------------
     * 🔷 EXAMPLES
     * ---------------------------------------------------------------------
     *
     * @example
     * // Select a single choice.
     * const result = await zexi.terminal.interactions.select({
     *     message: 'Choose an environment',
     *     choices: ['Development', 'Staging', 'Production']
     * });
     *
     * if (result.status === 'success') {
     *     const environment = result.selected[0];
     *     zexi.terminal.info(`Selected: ${environment.label}`);
     * }
     *
     * @example
     * // Allow multiple choices and identify them by stable IDs.
     * const result = await zexi.terminal.interactions.select({
     *     message: 'Choose components to install',
     *     choices: [
     *         { id: 'app', label: 'Application', isDefault: true },
     *         { id: 'docs', label: 'Documentation' },
     *         { id: 'cli', label: 'Command-line tools' }
     *     ],
     *     behavior: 'multi'
     * });
     *
     * if (result.status === 'success') {
     *     for (const choice of result.selected) {
     *         zexi.terminal.info(`Selected ${choice.id}: ${choice.label}`);
     *     }
     * }
     *
     * @example
     * // Handle cancellation separately from successful submission.
     * const result = await zexi.terminal.interactions.select({
     *     message: 'Choose an action',
     *     choices: ['Continue', 'Cancel'],
     *     escapeBehavior: 'cancel'
     * });
     *
     * if (result.status === 'cancelled') {
     *     zexi.terminal.info(`Selection cancelled (${result.type}).`);
     *     return;
     * }
     *
     * @example
     * // Apply custom formatting to selected choices.
     * const result = await zexi.terminal.interactions.select({
     *     message: 'Choose features',
     *     choices: ['Authentication', 'Logging', 'Caching'],
     *     behavior: 'multi',
     *     format: {
     *         selected: {
     *             color: 'green',
     *             style: 'bold'
     *         }
     *     }
     * });
     *
     * @example
     * // Reject the operation if the user does not respond in time.
     * try {
     *     const result = await zexi.terminal.interactions.select({
     *         message: 'Choose an environment',
     *         choices: ['Development', 'Staging', 'Production'],
     *         timeoutAfter: 30_000
     *     });
     *
     *     if (result.status === 'success') {
     *         deployTo(result.selected[0].id);
     *     }
     * } catch (error) {
     *     zexi.terminal.warn('The selection timed out or could not be started.');
     * }
     *
     * @since 1.0.4
     */
    select(options: TerminalSelectionOptions): Promise<SelectionResult> {
        return SelectionFeature.select(this.#_core, options);
    }
}

export default ZexiTerminalInteraction;
