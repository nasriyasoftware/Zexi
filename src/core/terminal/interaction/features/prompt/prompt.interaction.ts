import terminalIO from "../../../io";
import TerminalCell from "../../../screen/tom/cells/terminal.cell"
import TerminalFeature from "../../core/feature";
import type { TerminalPromptOptions } from "./types";
import type { ZexiTerminalInteractionsCore } from "../../core/interactions";

/**
 * ---------------------------------------------------------------------
 * 🔷 PROMPT FEATURE
 * ---------------------------------------------------------------------
 *
 * Implements the terminal prompt interaction.
 *
 * Encapsulates the logic required to collect user input through the
 * terminal's STDIN capture system, coordinating terminal entry management
 * with input capture and interaction lifecycle handling.
 *
 * This feature extends {@link TerminalFeature} to access the shared
 * terminal interaction core required for creating and managing terminal
 * entries.
 *
 * ---------------------------------------------------------------------
 * 🔷 RESPONSIBILITIES
 * ---------------------------------------------------------------------
 *
 * The prompt feature is responsible for:
 *
 * - Preparing a terminal entry for displaying the prompt and captured input.
 * - Reusing an existing terminal entry when one is supplied.
 * - Configuring and initiating the STDIN capture operation.
 * - Forwarding input privacy, Escape behavior, timeout, and validation
 *   configuration to the capture system.
 * - Managing the lifecycle of entries created specifically for the prompt.
 * - Preserving the lifecycle ownership of externally supplied entries.
 *
 * Input processing and keyboard event handling remain the responsibility
 * of the terminal's input capture system.
 *
 * ---------------------------------------------------------------------
 * 🔷 FEATURE ORCHESTRATION
 * ---------------------------------------------------------------------
 *
 * The static `prompt()` method serves as the feature's orchestration entry
 * point.
 *
 * It creates a feature instance using the supplied interaction core and
 * delegates execution to the instance's internal prompt operation.
 *
 * This separates feature initialization and invocation from the actual
 * interaction implementation.
 *
 * ---------------------------------------------------------------------
 * 🔷 ARCHITECTURAL ROLE
 * ---------------------------------------------------------------------
 *
 * `PromptFeature` is an internal feature implementation rather than a
 * consumer-facing interaction interface.
 *
 * It is invoked by the terminal interaction layer, which is responsible
 * for exposing the appropriate public API and supplying the owning
 * terminal's interaction core.
 *
 * The feature does not own terminal initialization, input infrastructure,
 * or the lifecycle of the shared interaction core.
 *
 * @internal
 * @since 1.0.4
 */
export class PromptFeature extends TerminalFeature {
    constructor(core: ZexiTerminalInteractionsCore) {
        super(core);
    }

    /**
     * Executes the prompt interaction.
     *
     * Coordinates terminal entry preparation, input capture, and entry
     * lifecycle management for a single prompt operation.
     *
     * ---------------------------------------------------------------------
     * 🔷 TERMINAL ENTRY MANAGEMENT
     * ---------------------------------------------------------------------
     *
     * A prompt requires a terminal entry to display the message and reflect
     * the input as it is being entered.
     *
     * The entry can either be supplied through the prompt configuration or
     * created specifically for the interaction.
     *
     * **Internally created entries**
     *
     * When no existing entry is supplied, a new entry is created through
     * the interaction core using the following template:
     *
     * ```text
     * {message}{input}
     * ```
     *
     * The `input` parameter is initialized to an empty string and subsequently
     * updated by the input capture system.
     *
     * Once input capture completes, the internally created entry is finalized.
     *
     * **Externally supplied entries**
     *
     * When an existing {@link TerminalCell} is supplied, it is reused rather
     * than creating another entry.
     *
     * If its template does not contain an `${input}` parameter, one is
     * appended automatically. A separating space is inserted when the
     * existing template is nonempty and does not already end with a space.
     *
     * The `input` parameter is initialized to an empty string before capture.
     * The supplied entry is not finalized by this feature; its lifecycle
     * remains the responsibility of its owner.
     *
     * ---------------------------------------------------------------------
     * 🔷 INPUT CAPTURE
     * ---------------------------------------------------------------------
     *
     * Input collection is delegated to the terminal's STDIN capture system.
     *
     * The prompt configuration is translated into the corresponding capture
     * options:
     *
     * - `privacy` controls the visibility of entered characters.
     * - `escapeBehavior` determines how the Escape key is handled.
     * - `timeoutAfter` configures automatic cancellation after inactivity.
     * - `onCustomValidation` provides custom input validation.
     *
     * The capture system is responsible for processing keyboard input,
     * updating the entry, validating submissions, and determining when
     * the interaction completes.
     *
     * ---------------------------------------------------------------------
     * 🔷 INPUT PRIVACY
     * ---------------------------------------------------------------------
     *
     * The `privacy` option controls how captured input is displayed without
     * modifying the actual value returned by the interaction.
     *
     * Supported modes:
     *
     * - `visible` — displays the entered value normally.
     * - `password` — displays one `*` character per entered character.
     * - `hidden` — does not display the entered value.
     *
     * The default mode is `visible`.
     *
     * ---------------------------------------------------------------------
     * 🔷 ESCAPE BEHAVIOR
     * ---------------------------------------------------------------------
     *
     * The `escapeBehavior` option determines how the Escape key is handled.
     *
     * Supported behaviors:
     *
     * - `cancel` — cancels the interaction and resolves with `null`.
     * - `reset` — clears the current input and continues the interaction.
     * - `ignore` — ignores the Escape key.
     *
     * The default behavior is `cancel`.
     *
     * Ctrl+C independently cancels the interaction, regardless of the
     * configured Escape behavior.
     *
     * ---------------------------------------------------------------------
     * 🔷 INPUT VALIDATION
     * ---------------------------------------------------------------------
     *
     * Custom validation is delegated through `onCustomValidation`.
     *
     * The callback receives the complete input value and a `reject` callback.
     * Calling `reject()` marks the input as invalid and supplies a message
     * to be displayed to the user.
     *
     * Validation may be synchronous or asynchronous.
     *
     * When asynchronous validation is in progress, further input is temporarily
     * disabled and the capture system displays `Please wait...`.
     *
     * When validation fails, the input is cleared and the validation message
     * is displayed before another submission is accepted.
     *
     * ---------------------------------------------------------------------
     * 🔷 TIMEOUT
     * ---------------------------------------------------------------------
     *
     * The `timeoutAfter` option configures automatic cancellation after a
     * period of inactivity.
     *
     * The timeout is reset whenever the user modifies the input. It therefore
     * represents an inactivity limit rather than a fixed duration for the
     * entire interaction.
     *
     * If omitted, the interaction has no timeout and waits indefinitely.
     *
     * When the timeout expires, the capture operation resolves with `null`.
     *
     * ---------------------------------------------------------------------
     * 🔷 COMPLETION AND CANCELLATION
     * ---------------------------------------------------------------------
     *
     * The captured value is returned without additional transformation.
     *
     * - A string, including an empty string, represents submitted input.
     * - `null` represents cancellation or timeout.
     *
     * Internally created entries are finalized after input capture completes.
     * Externally supplied entries remain active and are left under the
     * ownership of their caller.
     *
     * ---------------------------------------------------------------------
     * 🔷 ERROR HANDLING
     * ---------------------------------------------------------------------
     *
     * Errors encountered during entry creation or input capture propagate
     * through the returned promise.
     *
     * The entry finalization step is performed after input capture resolves.
     *
     * @param prompt - Optional configuration controlling entry presentation,
     *     input capture, validation, and interaction behavior.
     *
     * @param prompt.entry - Existing terminal entry to use for the interaction.
     *     If its template does not contain `${input}`, the parameter is
     *     appended automatically. The entry is not finalized by this feature.
     *
     * @param prompt.message - Message displayed before the captured input.
     *     Used when creating a new entry. When reusing an entry, its existing
     *     template determines the presentation, except when the template is
     *     missing and needs initialization.
     *
     * @param prompt.privacy - Controls how entered characters are displayed.
     *     Defaults to `visible`.
     *
     * @param prompt.escapeBehavior - Determines how the Escape key is handled.
     *     Defaults to `cancel`.
     *
     * @param prompt.timeoutAfter - Maximum period of inactivity, in
     *     milliseconds, before the interaction is cancelled. The timeout
     *     resets whenever the user modifies the input. If omitted, no timeout
     *     is applied.
     *
     * @param prompt.onCustomValidation - Optional synchronous or asynchronous
     *     input validation callback. Receives the submitted value and a
     *     `reject` callback used to reject the input with a message.
     *
     * @returns A promise resolving to the captured input string, or `null`
     *     when the interaction is cancelled or times out.
     *
     * @internal
     * @since 1.0.4
     */
    async prompt(prompt?: TerminalPromptOptions): Promise<string | null> {
        const isExternalEntry = prompt?.entry instanceof TerminalCell;

        const entry = await (() => {
            if (isExternalEntry) {
                const e = prompt.entry!;

                if (!e.template?.includes('${input}')) {
                    let t = e.template ?? prompt?.message ?? '';

                    if (t.length > 0 && !t.endsWith(' ')) {
                        t = t + ' ';
                    }

                    e.template = t + '${input}';
                }

                e.updateParams({ input: '' });
                return e;
            }

            return this.core.createEntry({
                template: `${prompt?.message ?? ''}` + '${input}',
                params: { input: '' }
            });
        })();

        const value = await terminalIO.input.capture(entry, {
            privacy: prompt?.privacy,
            escapeBehavior: prompt?.escapeBehavior,
            timeoutAfter: prompt?.timeoutAfter,
            onCustomValidation: prompt?.onCustomValidation
        });

        if (!isExternalEntry) {
            entry.finalize();
        }

        return value;
    }

    /**
     * Orchestrates execution of the prompt feature.
     *
     * Creates a feature instance with the supplied terminal interaction core
     * and delegates the prompt operation to that instance.
     *
     * This method acts as the static entry point for the prompt feature,
     * keeping feature initialization separate from its interaction logic.
     *
     * @param core - Interaction core associated with the owning terminal.
     * @param prompt - Configuration forwarded to the prompt implementation.
     *
     * @returns A promise resolving to the captured input string, or `null`
     *     when the interaction is cancelled or times out.
     *
     * @internal
     * @since 1.0.4
     */
    static prompt(
        core: ZexiTerminalInteractionsCore,
        prompt?: TerminalPromptOptions
    ): Promise<string | null> {
        return new PromptFeature(core).prompt(prompt);
    }
}