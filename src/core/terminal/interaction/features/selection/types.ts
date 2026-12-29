import { Prettify } from '@nasriya/atomix';
import type TerminalCell from '../../../screen/tom/cells/terminal.cell';
import type { AnsiBgColor, AnsiFgColor, AnsiStyle, PredefinedColor, PredefinedStyle } from '../../../styling/types';
import type { TerminalSelectionAlignment, TerminalSelectionBehavior, TerminalSelectionCancellationType, TerminalSelectionEscapeBehavior } from '../../core/selection';

/**
 * ---------------------------------------------------------------------
 * 🔷 CHOICE FORMATTING
 * ---------------------------------------------------------------------
 *
 * ANSI formatting options for a terminal choice label.
 *
 * A format describes the appearance of a choice in a particular
 * presentation state. Omitted properties use the defaults for that state
 * when the selection configuration is built.
 *
 * @since 1.0.4
 */
export type TerminalChoiceFormat = {
    /**
     * Foreground color applied to the choice label.
     *
     * @since 1.0.4
     */
    color?: AnsiFgColor | PredefinedColor;

    /**
     * Background color applied to the choice label.
     *
     * @since 1.0.4
     */
    bgColor?: AnsiBgColor | PredefinedColor;

    /**
     * Text style or list of styles applied to the choice label.
     *
     * @since 1.0.4
     */
    style?: AnsiStyle | PredefinedStyle | (AnsiStyle | PredefinedStyle)[];
};

/**
 * ---------------------------------------------------------------------
 * 🔷 SELECTION OPTIONS
 * ---------------------------------------------------------------------
 *
 * Configuration for a terminal selection interaction.
 *
 * A selection displays a message and at least two choices. The user can
 * navigate the choices, toggle selections, submit a result, or cancel the
 * interaction.
 *
 * ---------------------------------------------------------------------
 * 🔷 CHOICE CONFIGURATION
 * ---------------------------------------------------------------------
 *
 * Choices may be supplied as strings or as {@link TerminalSelectionChoice}
 * records. Labels are trimmed and must be non-empty and unique after
 * trimming. Records can additionally supply an identifier or mark the
 * initial highlighted choice.
 *
 * The first choice is highlighted when no default is specified. Highlighting
 * a choice does not select or submit it.
 *
 * ---------------------------------------------------------------------
 * 🔷 SELECTION BEHAVIOR
 * ---------------------------------------------------------------------
 *
 * `alignment` determines the navigation keys and layout. `behavior` determines
 * whether Space toggles one choice or multiple choices. Enter submits the
 * explicitly selected choices, or the highlighted choice if none are selected.
 *
 * Escape can cancel the interaction or be ignored. Ctrl+C cancels it in either
 * mode. A configured timeout rejects the selection promise when it expires.
 *
 * ---------------------------------------------------------------------
 * 🔷 ENTRY OWNERSHIP
 * ---------------------------------------------------------------------
 *
 * An entry created by the feature is finalized when a submission,
 * cancellation, or timeout is displayed. A supplied entry is reused and
 * updated, but remains owned by the caller and is not finalized by the feature.
 *
 * @example
 * ```ts
 * const options: TerminalSelectionOptions = {
 *     message: 'Choose components',
 *     choices: [
 *         { id: 'app', label: 'Application', isDefault: true },
 *         { id: 'docs', label: 'Documentation' }
 *     ],
 *     behavior: 'multi',
 *     format: {
 *         selected: { color: 'green', style: 'bold' }
 *     }
 * };
 * ```
 *
 * @since 1.0.4
 */
export type TerminalSelectionOptions = {
    /**
     * Existing terminal entry used to display the selection.
     *
     * The feature replaces its template and updates its parameters and final
     * output. The caller remains responsible for finalizing a supplied entry.
     * When omitted, the feature creates its own entry and finalizes it on
     * submission, cancellation, or timeout.
     *
     * @since 1.0.4
     */
    entry?: TerminalCell;

    /**
     * Message displayed above the available choices.
     *
     * Must be a string containing at least one non-whitespace character.
     * The message is displayed as supplied.
     *
     * @since 1.0.4
     */
    message: string;

    /**
     * Choices presented in navigation order.
     *
     * At least two choices are required. Each choice may be a label string or
     * a {@link TerminalSelectionChoice} record. Labels must be non-empty and
     * unique after trimming. Explicit identifiers must be non-empty and unique.
     *
     * @since 1.0.4
     */
    choices: (TerminalSelectionChoice | string)[];

    /**
     * Layout used for keyboard navigation.
     *
     * - `vertical` — navigates using the Up and Down arrow keys.
     * - `horizontal` — navigates using the Left and Right arrow keys.
     *
     * @default 'vertical'
     * @since 1.0.4
     */
    alignment?: TerminalSelectionAlignment;

    /**
     * Determines whether the user can select one or multiple choices.
     *
     * - `single` — selecting an item replaces the previous selection.
     * - `multi` — selecting an item toggles its selection independently.
     *
     * @default 'single'
     * @since 1.0.4
     */
    behavior?: TerminalSelectionBehavior;

    /**
     * Determines how the selection interaction responds to Escape.
     *
     * - `cancel` — cancels the interaction with a soft cancellation result.
     * - `ignore` — ignores Escape.
     *
     * Ctrl+C cancels the interaction regardless of this setting.
     *
     * @default 'cancel'
     * @since 1.0.4
     */
    escapeBehavior?: TerminalSelectionEscapeBehavior;

    /**
     * Maximum time in milliseconds to wait after the terminal session is
     * acquired.
     *
     * Must be a non-negative integer. A value of `0` disables the timeout.
     * When the timeout expires, the selection promise rejects with an
     * {@link Error}.
     *
     * @default 0
     * @since 1.0.4
     */
    timeoutAfter?: number;

    /**
     * Formatting for choices in their normal, highlighted, and selected
     * states.
     *
     * Each state can override individual formatting properties. Omitted
     * properties retain that state's default. A selected choice uses the
     * selected format even when it is also highlighted.
     *
     * The defaults are white for normal choices, bright cyan for highlighted
     * choices, and bright green with underline for selected choices.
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

        /**
         * Format for a choice that has been selected.
         *
         * @since 1.0.4
         */
        selected?: TerminalChoiceFormat;
    };
};

/**
 * A choice with an optional identifier and default highlight marker.
 *
 * Use a record when a caller needs a stable identifier or wants to specify
 * the initial highlight. A plain string supplies only the label and receives
 * a generated identifier.
 *
 * @since 1.0.4
 */
export type TerminalSelectionChoice = {
    /**
     * Text displayed for the choice.
     *
     * The label is trimmed during configuration. It must remain non-empty
     * after trimming and must be unique within the selection.
     *
     * @since 1.0.4
     */
    label: string;

    /**
     * Identifier returned with the selected choice.
     *
     * When supplied, the identifier must contain a non-whitespace character
     * and be unique within the selection. The supplied value is preserved
     * as written. When omitted, an identifier is generated.
     *
     * @since 1.0.4
     */
    id?: string;

    /**
     * Marks the choice to highlight when the interaction begins.
     *
     * At most one choice may be marked. If no choice is marked, the first
     * choice is highlighted. Highlighting does not select or submit it.
     *
     * The current parser treats any supplied boolean, including `false`,
     * as a marker. Omit this property on choices that should not be marked.
     *
     * @since 1.0.4
     */
    isDefault?: boolean;
};

/**
 * Normalized choice used by the selection feature.
 *
 * Both the trimmed label and identifier are required after configuration.
 * The default marker is stored separately as the default choice identifier.
 *
 * @internal
 * @since 1.0.4
 */
export type TerminalSelectionConfigsChoice = Prettify<Required<Omit<TerminalSelectionChoice, 'isDefault'>>>;

/**
 * Resolved configuration and interaction state owned by the selection feature.
 *
 * The feature builds this configuration from {@link TerminalSelectionOptions}
 * before preparing the entry and acquiring the selection session. Unlike the
 * public options, this configuration contains resolved values and initialized
 * state required by the interaction lifecycle.
 *
 * @internal
 * @since 1.0.4
 */
export type TerminalSelectionConfigs = {
    /**
     * Entry used to display the message, choices, and final result.
     *
     * Assigned during configuration using the caller-supplied entry or an
     * entry created through the interaction core.
     *
     * @since 1.0.4
     */
    cell: TerminalCell;

    /**
     * Indicates whether the feature created the entry.
     *
     * Determines entry ownership and whether the feature is responsible for
     * finalizing it when the interaction completes.
     *
     * @default `true` when no entry is supplied; otherwise `false`
     * @since 1.0.4
     */
    isCellInternal: boolean;

    /**
     * Message displayed above the choices.
     *
     * Contains the validated message supplied through
     * {@link TerminalSelectionOptions.message}.
     *
     * @since 1.0.4
     */
    message: string;

    /**
     * Normalized choices in navigation order.
     *
     * Each choice contains a validated, trimmed label and a resolved
     * identifier. Identifiers supplied by the caller are preserved; missing
     * identifiers are generated during configuration.
     *
     * @since 1.0.4
     */
    choices: TerminalSelectionConfigsChoice[];

    /**
     * Identifier of the choice to highlight when the session begins.
     *
     * Resolved from the choice marked with `isDefault`. When no choice is
     * marked, this identifies the first choice.
     *
     * @default Identifier of the first choice
     * @since 1.0.4
     */
    defaultChoiceId?: string;

    /**
     * Layout and navigation direction for the choices.
     *
     * Determines the arrangement of the choices and the arrow keys used
     * to navigate between them.
     *
     * @default 'vertical'
     * @since 1.0.4
     */
    alignment: TerminalSelectionAlignment;

    /**
     * Determines whether the user can select one choice or multiple choices.
     *
     * In single-selection mode, selecting a choice replaces the previous
     * selection. In multi-selection mode, each choice can be toggled
     * independently.
     *
     * @default 'single'
     * @since 1.0.4
     */
    behavior: TerminalSelectionBehavior;

    /**
     * Determines how Escape is handled while the selection is active.
     *
     * Ctrl+C remains a cancellation input regardless of this setting.
     *
     * @default 'cancel'
     * @since 1.0.4
     */
    escapeBehavior: TerminalSelectionEscapeBehavior;

    /**
     * Timeout duration and active timer handle.
     *
     * A duration of `0` disables the timeout. When enabled, the handler
     * references the active timer and is cleared when the interaction settles.
     *
     * @since 1.0.4
     */
    timeout: {
        /**
         * Maximum interaction duration in milliseconds, measured after the
         * terminal session has been acquired.
         *
         * A value of `0` disables the timeout.
         *
         * @default 0
         * @since 1.0.4
         */
        duration: number;

        /**
         * Active timeout handle, or `null` when no timeout is running.
         *
         * @default `null`
         * @since 1.0.4
         */
        handler: NodeJS.Timeout | null;
    };

    /**
     * Resolved formatting for each choice presentation state.
     *
     * Each state contains its effective formatting options after applying
     * the corresponding defaults and any overrides supplied by the caller.
     *
     * @since 1.0.4
     */
    format: {
        /**
         * Formatting applied to choices that are neither highlighted nor
         * selected.
         *
         * @default White foreground
         * @since 1.0.4
         */
        normal: TerminalChoiceFormat;

        /**
         * Formatting applied to the highlighted choice when it is not selected.
         *
         * @default Bright cyan foreground
         * @since 1.0.4
         */
        highlighted: TerminalChoiceFormat;

        /**
         * Formatting applied to selected choices, including a choice that is
         * also currently highlighted.
         *
         * @default Bright green foreground with underline
         * @since 1.0.4
         */
        selected: TerminalChoiceFormat;
    };
};

/**
 * Result returned when the user submits a selection.
 *
 * The selected choices are returned in their original navigation order. If no
 * choice was explicitly selected, the highlighted choice is returned instead.
 * The array contains at least one choice, including in single-selection mode.
 *
 * @since 1.0.4
 */
export type SelectionSuccessResult = {
    /**
     * Discriminator identifying a submitted selection.
     *
     * @since 1.0.4
     */
    status: 'success';

    /**
     * Identifiers and labels of the submitted choices.
     *
     * Each item contains the resolved identifier and label of a selected
     * choice. The array preserves the original navigation order.
     *
     * @since 1.0.4
     */
    selected: TerminalSelectionConfigsChoice[];
};

/**
 * Result returned when the user cancels the selection interaction.
 *
 * Cancellation resolves the promise with this result. A timeout rejects the
 * promise instead.
 *
 * @since 1.0.4
 */
export type SelectionCancelResult = {
    /**
     * Discriminator identifying a cancelled interaction.
     *
     * @since 1.0.4
     */
    status: 'cancelled';

    /**
     * Cancellation source.
     *
     * Escape produces `soft` when cancellation is enabled, while Ctrl+C
     * produces `hard`.
     *
     * @since 1.0.4
     */
    type: TerminalSelectionCancellationType;
};

/**
 * Result of a terminal selection interaction.
 *
 * Inspect `status` to distinguish a submitted selection from user
 * cancellation. Validation, session acquisition, and timeout failures reject
 * the promise and are not represented by this union.
 *
 * @since 1.0.4
 */
export type SelectionResult = SelectionSuccessResult | SelectionCancelResult;