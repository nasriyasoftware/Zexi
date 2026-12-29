import type { TerminalSelectionCore } from "./terminal.selection.core";

export type ExcludeFirstArg<T extends (...args: any[]) => any> =
    T extends (first: any, ...rest: infer R) => any ? R : never;

/**
 * Names of events emitted by {@link TerminalSelectionCore}.
 *
 * @since 1.0.4
 */
export type TerminalSelectionEvent = keyof TerminalSelectionEvents;

/**
 * Event-handler definitions for {@link TerminalSelectionCore}.
 *
 * Maps each supported event to its corresponding handler signature.
 *
 * @since 1.0.4
 */
export type TerminalSelectionEvents = {
    /**
     * Emitted when the user submits the current selection.
     *
     * The event does not carry a selection payload. Consumers can retrieve
     * the current selection state from the core when handling the event.
     */
    submit: () => void;

    /**
     * Emitted when the user cancels the selection interaction.
     *
     * @param type - Indicates whether cancellation originated from an explicit
     * Escape-key action (`soft`) or an interrupting keyboard action (`hard`),
     * such as Ctrl+C.
     */
    cancel: (type: TerminalSelectionCancellationType) => void;

    /**
     * Emitted whenever the selection state changes.
     *
     * This event distinguishes between changes to the currently highlighted
     * item and changes to the selected items.
     *
     * @param type - Identifies whether the change concerns the highlighted
     * item or the actual selection.
     */
    change: (type: TerminalSelectionChangeType) => void;
}

/**
 * Categories of changes reported by {@link TerminalSelectionCore}.
 *
 * @since 1.0.4
 */
export type TerminalSelectionChangeType = typeof TerminalSelectionCore.consts.CHANGE_TYPE[number];

/**
 * Categories of cancellation supported by {@link TerminalSelectionCore}.
 *
 * @since 1.0.4
 */
export type TerminalSelectionCancellationType = typeof TerminalSelectionCore.consts.CALCELLATION_TYPE[number];

/**
 * Supported layouts for navigating selection choices.
 *
 * Determines which directional keyboard inputs are used to move the
 * highlighted item.
 *
 * @since 1.0.4
 */
export type TerminalSelectionAlignment = typeof TerminalSelectionCore.consts.SELECTION_ALIGNMENT[number];

/**
 * Supported selection behaviors.
 *
 * Determines whether the user can select only one choice or multiple
 * choices simultaneously.
 *
 * @since 1.0.4
 */
export type TerminalSelectionBehavior = typeof TerminalSelectionCore.consts.SELECTION_BEHAVIOR[number];

/**
 * Supported behaviors when the Escape key is received.
 *
 * Determines whether Escape cancels the selection interaction or is ignored.
 *
 * @since 1.0.4
 */
export type TerminalSelectionEscapeBehavior = typeof TerminalSelectionCore.consts.ESCAPE_BEHAVIOR[number];

/**
 * Configuration options for {@link TerminalSelectionCore}.
 *
 * Defines the available choices and controls how the selection interaction
 * behaves and responds to keyboard navigation.
 *
 * @since 1.0.4
 */
export interface TerminalSelectionCoreOptions {
    /**
     * Choices presented to the user.
     *
     * Each string represents one selectable item. The order of this array
     * determines the navigation order and the indices used internally to
     * track highlighted and selected items.
     */
    choices: string[];

    /**
     * Layout used for keyboard navigation.
     *
     * - `vertical` — navigates using the Up and Down arrow keys.
     * - `horizontal` — navigates using the Left and Right arrow keys.
     *
     * @default 'vertical'
     */
    alignment?: TerminalSelectionAlignment;

    /**
     * Determines whether the user can select one or multiple choices.
     *
     * - `single` — selecting an item replaces the previous selection.
     * - `multi` — selecting an item toggles its selection independently.
     *
     * @default 'single'
     */
    behavior?: TerminalSelectionBehavior;

    /**
     * Determines how the selection interaction responds to the Escape key.
     *
     * - `cancel` — emits a soft cancellation event.
     * - `ignore` — ignores the Escape key.
     *
     * @default 'cancel'
     */
    escapeBehavior?: TerminalSelectionEscapeBehavior;
}

/**
 * Internal state representing the current selection configuration.
 *
 * Maintains the highlighted item, selected item indices, and the complete
 * collection of selectable items. The internal item collection is kept
 * separately from its public-facing counterpart so that the core can mutate
 * selection state without exposing mutable item objects to consumers.
 *
 * Selected indices correspond to positions in the original
 * {@link TerminalSelectionCoreOptions.choices} array.
 *
 * @internal
 * @since 1.0.4
 */
export interface TerminalSelectionConfig {
    /**
     * Indices of currently selected items.
     *
     * Each index identifies an item in {@link TerminalSelectionConfig.items}.
     * A Set prevents duplicate indices and provides efficient membership
     * checks when toggling an item's selection state.
     *
     * In single-selection mode, the core uses this collection to identify
     * the previously selected item when another item is toggled. The
     * collection is maintained internally and is not exposed directly.
     *
     * @since 1.0.4
     */
    selected: Set<number>;

    /**
     * Index of the currently highlighted item.
     *
     * Identifies the item that receives keyboard-driven selection actions.
     * The value is initialized to `-1` and is replaced with the index of
     * the first available item when the choices are initialized.
     *
     * @since 1.0.4
     */
    highlighted: number;

    /**
     * Mutable internal representations of the available selectable items.
     *
     * The order matches the original choices array. The core uses these
     * objects as the authoritative state for item labels, selection status,
     * and highlight status. Navigation and selection operations update
     * these objects directly.
     *
     * @since 1.0.4
     */
    items: TerminalSelectionItem[];

    /**
     * Read-only public representations corresponding to {@link TerminalSelectionConfig.items}.
     *
     * Each entry is a frozen object whose property getters read from its
     * corresponding internal item. This keeps the public representations
     * synchronized with internal state without allowing consumers to modify
     * the item properties or replace the objects themselves.
     *
     * The array is maintained separately from `items`; its entries preserve
     * the same order and one-to-one correspondence with the internal items.
     *
     * @since 1.0.4
     */
    publicItems: TerminalSelectionOption[];
}

/**
 * Internal representation of an individual selectable item.
 *
 * Tracks the item's display id and its current interaction states.
 *
 * @internal
 * @since 1.0.4
 */
export interface TerminalSelectionItem {
    /**
     * The ID of this choice.
     * @since 1.0.4
     */
    id: string;

    /**
     * Whether this item is currently highlighted by keyboard navigation.
     *
     * Highlighting identifies the item currently targeted by navigation
     * without necessarily changing its selection state.
     * 
     * @since 1.0.4
     */
    highlighted: boolean;

    /**
     * Whether this item is currently part of the selection.
     * @since 1.0.4
     */
    selected: boolean;
}

/**
 * Public read-only view of a selectable item.
 *
 * Prevents consumers from assigning to an item's properties while retaining
 * the same property structure as the mutable internal representation.
 * The selection core exposes these views rather than its internal item
 * objects, allowing consumers to inspect current item state without
 * modifying it.
 *
 * @since 1.0.4
 */
export type TerminalSelectionOption = Readonly<TerminalSelectionItem>;