import type TerminalCell from '../../../screen/tom/cells/terminal.cell';

/**
 * Options for configuring a terminal confirmation prompt.
 *
 * @remarks
 * These options control how the confirmation prompt is displayed and how
 * input is handled while waiting for the user to confirm or reject the
 * operation.
 *
 * The prompt accepts a simple yes/no response. Pressing Enter without
 * explicitly selecting an answer uses the configured {@link default} value.
 *
 * @example
 * ```ts
 * const confirmed = await terminal.confirm(
 *     'Are you sure you want to continue?',
 *     {
 *         default: false
 *     }
 * );
 * ```
 *
 * @example
 * ```ts
 * const confirmed = await terminal.confirm(
 *     'Overwrite the existing file?',
 *     {
 *         default: true,
 *         timeoutAfter: 30_000
 *     }
 * );
 *
 * if (confirmed === null) {
 *     // The confirmation timed out or was cancelled.
 * }
 * ```
 *
 * @since 1.0.0
 */
export type TerminalConfirmInlineOptions = {
    /**
     * An existing terminal entry to use for displaying the confirmation.
     *
     * When provided, the confirmation uses this entry instead of creating a
     * new one. The entry must provide an `input` parameter because the
     * confirmation state is displayed through that parameter.
     *
     * When omitted, the confirmation creates and manages its own terminal
     * entry using the message passed to {@link Terminal.confirm}.
     *
     * @since 1.0.0
     */
    entry?: TerminalCell;

    /**
     * The value to use when the user submits the confirmation without
     * explicitly selecting an answer.
     *
     * `true` means the confirmation is granted by default, while `false`
     * means it is denied by default.
     *
     * @default false
     *
     * @since 1.0.0
     */
    default?: boolean;

    /**
     * The amount of time, in milliseconds, after which the confirmation is
     * automatically cancelled due to inactivity.
     *
     * When the timeout expires, the confirmation resolves with `null`.
     *
     * If omitted, the confirmation has no timeout and remains active until
     * the user explicitly confirms, denies, or cancels it.
     *
     * The value must be at least `1000` milliseconds. Supply a finite
     * duration; the current runtime range checks do not explicitly reject
     * `NaN`.
     *
     * @since 1.0.0
     */
    timeoutAfter?: number;
};