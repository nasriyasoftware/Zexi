import type TerminalCell from "../../../screen/tom/cells/terminal.cell";
import type { TerminalChoiceFormat } from "../selection";
import type { TerminalSelectionEscapeBehavior } from "../../core/selection";

/**
 * Options for the terminal's choice-based confirmation interaction.
 *
 * Confirmation presents two horizontal choices. The cancel choice appears
 * first and is initially highlighted by default. The confirm choice appears second.
 *
 * @since 1.0.4
 */
export type TerminalConfirmOptions = {
    /**
     * Existing terminal entry used to display the confirmation.
     *
     * The selection feature replaces the entry's template and updates its
     * content with the interaction and result. A supplied entry remains
     * owned by the caller and is not finalized by the feature.
     *
     * When omitted, the feature creates an entry and finalizes it when a
     * submission, cancellation, or timeout is displayed.
     *
     * @since 1.0.4
     */
    entry?: TerminalCell;

    /**
     * Maximum interaction duration in milliseconds after the selection
     * session is acquired.
     *
     * Must be a non-negative integer. A value of `0` disables the timeout.
     * Expiration rejects the confirmation promise with an `Error`.
     *
     * @default 0
     * @since 1.0.4
     */
    timeoutAfter?: number;

    /**
     * Controls the Escape key while the confirmation is active.
     *
     * - `ignore` leaves the interaction active when Escape is pressed.
     * - `cancel` resolves a soft cancellation using `choices.default`.
     *
     * Ctrl+C produces a hard cancellation and resolves to `null` in either
     * mode.
     *
     * If the property is explicitly set to `undefined`, selection applies
     * its `cancel` default.
     *
     * @default 'ignore'
     * @since 1.0.4
     */
    escapeBehavior?: TerminalSelectionEscapeBehavior;

    /**
     * Labels and soft-cancellation action for the two choices.
     *
     * The cancel choice appears first with the label `No`. The confirm
     * choice appears second with the label `Yes`. Labels can be supplied
     * as strings or records containing a `label` property.
     *
     * @since 1.0.4
     */
    choices?: {
        /**
         * Action returned when Escape produces a soft cancellation.
         *
         * `confirm` resolves to `true` and `cancel` resolves to `false`.
         * The initial highlight is controlled by `choices.highlight`.
         *
         * @default 'cancel'
         * @since 1.0.4
         */
        default?: 'confirm' | 'cancel';

        /**
         * Choice to highlight when the interaction begins.
         * Highlighting does not submit the choice or affect Escape cancellation.
         *
         * @default 'cancel'
         * @since 1.0.6
         */
        highlight?: 'confirm' | 'cancel';

        /**
         * Label for the affirmative choice.
         *
         * The label must be non-blank and distinct from the cancel label
         * after trimming.
         *
         * @default 'Yes'
         * @since 1.0.4
         */
        confirm?: string | {
            /**
             * Text displayed for the affirmative choice.
             *
             * @default 'Yes'
             * @since 1.0.4
             */
            label?: string;
        };

        /**
         * Label for the cancel choice.
         *
         * The label must be non-blank and distinct from the confirm label
         * after trimming.
         *
         * @default 'No'
         * @since 1.0.4
         */
        cancel?: string | {
            /**
             * Text displayed for the cancel choice.
             *
             * @default 'No'
             * @since 1.0.4
             */
            label?: string;
        };
    };

    /**
     * Formatting overrides for the normal and highlighted choice states.
     *
     * Confirmation starts with white text on a bright black background for
     * normal choices and black text on a bright cyan background for the
     * highlighted choice. A supplied state replaces that state's confirmation
     * format. The selection feature fills omitted properties using its own
     * defaults.
     *
     * Selected choices use the selection feature's default selected format.
     *
     * @since 1.0.4
     */
    format?: {
        /**
         * Format for a choice that is neither highlighted nor selected.
         *
         * @since 1.0.4
         */
        normal?: TerminalChoiceFormat;

        /**
         * Format for the highlighted choice when it is not selected.
         *
         * @since 1.0.4
         */
        highlighted?: TerminalChoiceFormat;
    };
};
