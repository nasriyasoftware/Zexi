import atomix from "@nasriya/atomix";
import KeyInputCapture from "../../../io/input/assets/capture/key.input.capture";
import { EventEmitter } from "@nasriya/atomix/tools";
import type { StdinKeyInputConsumerHandler } from "../../../io";
import type {
    TerminalSelectionAlignment,
    TerminalSelectionBehavior,
    TerminalSelectionConfig,
    TerminalSelectionCoreOptions,
    TerminalSelectionEscapeBehavior,
    TerminalSelectionEvent,
    TerminalSelectionEvents,
    TerminalSelectionItem,
    TerminalSelectionOption
} from "./types";

const hasOwnProp = atomix.dataTypes.record.hasOwnProperty;

/**
 * -----------------------------------------------------------------------------
 * 🔷 Terminal Selection Core
 * -----------------------------------------------------------------------------
 *
 * Provides the state-management and keyboard-interaction foundation for
 * terminal selection features.
 *
 * This class is deliberately independent of terminal rendering and presentation.
 * It owns the selection state, interprets keyboard input, updates highlighted
 * and selected items, and emits events describing changes to that state.
 * Higher-level terminal features are responsible for acquiring the input
 * session, rendering the exposed item state, and deciding how submission and
 * cancellation events should affect their own lifecycle.
 *
 * The core supports two navigation alignments:
 * - `vertical`: Items are navigated using the Up and Down arrow keys.
 * - `horizontal`: Items are navigated using the Left and Right arrow keys.
 *
 * It also supports two selection behaviors:
 * - `single`: At most one item can be selected at a time.
 * - `multi`: Multiple items can be selected independently.
 *
 * The highlighted item and selected items are tracked independently. Highlighting
 * an item does not select it, and changing the highlighted item does not alter
 * the current selection.
 *
 * Public item representations are maintained separately from mutable internal
 * items. Each public representation exposes live property getters referencing
 * its corresponding internal item. This allows consumers to inspect current
 * selection state without obtaining mutable references to the core's internal
 * objects.
 *
 * Keyboard input is received through {@link KeyInputCapture}. The associated
 * input session is exposed to consumers through {@link session}, leaving
 * acquisition and release of terminal input under the control of the feature
 * that owns the interaction.
 *
 * @since 1.0.4
 */
export class TerminalSelectionCore {
    /**
     * Determines the direction in which selectable items are arranged.
     *
     * This value controls which pair of directional keys is interpreted as
     * navigation input by the keyboard handler.
     *
     * - `vertical`: Up and Down navigate between items.
     * - `horizontal`: Left and Right navigate between items.
     *
     * The value is immutable after construction.
     *
     * @internal
     * @since 1.0.4
     */
    readonly #_alignment: TerminalSelectionAlignment = 'vertical';

    /**
     * Determines how item selections are maintained.
     *
     * - `single`: Selecting an item replaces the previous selection.
     * - `multi`: Selecting an item does not affect other selected items.
     *
     * This setting affects only selection updates. It does not restrict
     * highlighting or determine whether a selection must exist when the
     * interaction is submitted.
     *
     * The value is immutable after construction.
     *
     * @internal
     * @since 1.0.4
     */
    readonly #_behavior: TerminalSelectionBehavior = 'single';

    /**
     * Determines how the Escape key is handled.
     *
     * - `cancel`: Emits a soft cancellation event.
     * - `ignore`: Does not emit a cancellation event.
     *
     * This setting does not affect hard cancellation through Ctrl+C.
     *
     * The value is immutable after construction.
     *
     * @internal
     * @since 1.0.4
     */
    readonly #_escapeBehavior: TerminalSelectionEscapeBehavior = 'cancel';

    /**
     * Captures keyboard input for this selection instance.
     *
     * The capture abstraction translates the underlying input session into
     * parsed keyboard events. The selection core subscribes to those events
     * and delegates their interpretation to {@link #_handler}.
     *
     * The capture session is intentionally not acquired here. Session ownership
     * belongs to the consuming terminal feature, which determines when the
     * interaction begins and ends.
     *
     * @internal
     * @since 1.0.4
     */
    readonly #_capturer = new KeyInputCapture;

    /**
     * Dispatches events emitted by the selection core.
     *
     * The event emitter separates state management from the code consuming
     * the selection interaction. Consumers can subscribe to selection changes,
     * highlight changes, submission, and cancellation without depending on
     * the internal controller or keyboard handler.
     *
     * Event handlers are invoked by the corresponding asynchronous operations
     * after their state updates have been applied.
     *
     * @internal
     * @since 1.0.4
     */
    readonly #_events = new EventEmitter<TerminalSelectionEvents>;

    /**
     * Maintains the mutable selection state and its public representations.
     *
     * The state consists of four properties:
     *
     * - `highlighted`: Index of the currently highlighted item.
     * - `selected`: Set of indices representing currently selected items.
     * - `items`: Mutable internal item representations.
     * - `publicItems`: Read-only live representations exposed to consumers.
     *
     * Item indices correspond to their positions in the original choices
     * collection. The internal and public item collections preserve this order,
     * ensuring that an item can be identified consistently across navigation,
     * selection tracking, and presentation.
     *
     * `items` is the authoritative source of item state. Each entry in
     * `publicItems` references its corresponding internal item through property
     * getters rather than maintaining an independent copy of its values.
     * Consequently, public representations always reflect the latest internal
     * state without requiring synchronization after every update.
     *
     * The selected-index Set prevents duplicate indices and allows selection
     * membership to be updated efficiently. In single-selection mode, the
     * controller maintains at most one selected index.
     *
     * @internal
     * @since 1.0.4
     */
    readonly #_selections: TerminalSelectionConfig = {
        highlighted: -1,
        selected: new Set,
        items: [],
        publicItems: []
    }

    /**
     * Internal operations for modifying the selection state.
     *
     * Centralizes highlight navigation and selection toggling so that keyboard
     * handling does not directly manipulate the underlying state. Each operation
     * is responsible for applying its state transition and emitting the
     * corresponding change event.
     *
     * These operations are implementation details; consumers interact with
     * their results through the public item representations and event API.
     *
     * @internal
     * @since 1.0.4
     */
    readonly #_controller = {
        /**
         * Controls the currently highlighted item.
         *
         * All navigation operations ultimately delegate to `apply`, ensuring
         * that the previous and next highlighted states are updated together
         * and that a single highlight-change event is emitted for the transition.
         *
         * @internal
         * @since 1.0.4
         */
        highlight: {
            /**
             * Advances the highlight by one item.
             *
             * Calculates the next index relative to the current highlighted
             * position. When the current position is the final item, navigation
             * wraps around to the first item.
             *
             * The calculated index is passed to `apply`, which performs the
             * actual state mutation and event dispatch.
             *
             * @internal
             * @since 1.0.4
             */
            next: async () => {
                const maxIndex = this.#_selections.items.length - 1;
                const currentValue = this.#_selections.highlighted;
                const newValue = currentValue === maxIndex ? 0 : currentValue + 1;

                await this.#_controller.highlight.apply(newValue);
            },

            /**
             * Moves the highlight back by one item.
             *
             * Calculates the previous index relative to the current highlighted
             * position. When the current position is the first item, navigation
             * wraps around to the final item.
             *
             * The calculated index is passed to `apply`, which performs the
             * actual state mutation and event dispatch.
             *
             * @internal
             * @since 1.0.4
             */
            prev: async () => {
                const maxIndex = this.#_selections.items.length - 1;
                const currentValue = this.#_selections.highlighted;
                const newValue = currentValue === 0 ? maxIndex : currentValue - 1;

                await this.#_controller.highlight.apply(newValue);
            },

            /**
             * Applies a new highlighted index.
             *
             * Clears the highlighted state from the previously active item,
             * marks the item at `newValue` as highlighted, and updates the
             * authoritative highlighted index.
             *
             * Once the state transition is complete, emits a `change` event
             * with the `highlight` change type.
             *
             * This operation assumes that both the current highlighted index
             * and the requested index refer to valid entries in the internal
             * item collection. Index validation is not performed here because
             * the controller's navigation operations derive their indices
             * from the existing collection.
             *
             * @param newValue - Index of the item that should become highlighted.
             *
             * @internal
             * @since 1.0.4
             */
            apply: async (newValue: number) => {
                this.#_selections.items[this.#_selections.highlighted].highlighted = false;
                this.#_selections.items[newValue].highlighted = true;
                this.#_selections.highlighted = newValue;

                await this.#_events.emit('change', 'highlight');
            }
        },

        /**
         * Toggles the selection state of the currently highlighted item.
         *
         * In single-selection mode, the previously selected item is deselected
         * before the highlighted item is processed. In multi-selection mode,
         * existing selections remain unchanged, allowing the highlighted item
         * to be toggled independently.
         *
         * The selected-index Set and the corresponding internal item's
         * `selected` property are updated together to keep both representations
         * consistent.
         *
         * A `change` event with the `selection` change type is emitted after
         * the state update.
         *
         * Selection is intentionally independent of submission requirements.
         * This operation only changes selection state; whether an interaction
         * requires one or more selected items is a responsibility of the
         * consuming feature.
         *
         * @internal
         * @since 1.0.4
         */
        toggleHighlighted: async () => {
            const currentIndex = this.#_selections.highlighted;
            const selectedItems = this.#_selections.selected;

            if (this.#_behavior === 'single') {
                for (const selectionIndex of selectedItems) {
                    if (selectionIndex === currentIndex) { continue; }
                    this.#_selections.items[selectionIndex].selected = false;
                }
            }

            const item = this.#_selections.items[currentIndex];

            if (item.selected) {
                item.selected = false;
                selectedItems.delete(currentIndex);
            } else {
                item.selected = true;
                selectedItems.add(currentIndex);
            }

            await this.#_events.emit('change', 'selection');
        }
    }

    /**
     * Interprets captured keyboard input and delegates supported actions.
     *
     * This handler acts as the boundary between parsed keyboard input and
     * selection operations. It does not manipulate selection state directly;
     * navigation and selection changes are delegated to {@link #_controller},
     * while submission and cancellation are dispatched through {@link #_events}.
     *
     * Supported input:
     *
     * | Input | Behavior |
     * | --- | --- |
     * | Up | Moves to the previous item when vertically aligned. |
     * | Down | Moves to the next item when vertically aligned. |
     * | Left | Moves to the previous item when horizontally aligned. |
     * | Right | Moves to the next item when horizontally aligned. |
     * | Space | Toggles the highlighted item's selection state. |
     * | Ctrl+C | Emits a hard cancellation event. |
     * | Escape | Emits a soft cancellation event when configured to do so. |
     * | Enter | Emits a submission event. |
     *
     * Directional input that does not match the configured alignment is ignored.
     * Unsupported key types and character input other than Space are also ignored.
     *
     * The handler awaits controller operations and event dispatches, preserving
     * their asynchronous execution order within the input event.
     *
     * @internal
     * @since 1.0.4
     */
    readonly #_handler: StdinKeyInputConsumerHandler = async (key) => {
        const { highlight, toggleHighlighted } = this.#_controller;
        const alignment = this.#_alignment;
        const events = this.#_events;

        switch (key.type) {
            case 'up': {
                if (alignment === 'vertical') {
                    await highlight.prev();
                }

                break;
            }

            case 'down': {
                if (alignment === 'vertical') {
                    await highlight.next();
                }

                break;
            }

            case 'right': {
                if (alignment === 'horizontal') {
                    await highlight.next();
                }

                break;
            }

            case 'left': {
                if (alignment === 'horizontal') {
                    await highlight.prev();
                }

                break;
            }

            case 'character': {
                if (key.value === ' ') {
                    await toggleHighlighted();
                }

                break;
            }

            case 'ctrl': {
                if (key.value === 'c') {
                    await events.emit('cancel', 'hard');
                }

                break;
            }

            case 'escape': {
                if (this.#_escapeBehavior === 'cancel') {
                    await events.emit('cancel', 'soft');
                }

                break;
            }

            case 'enter': {
                await events.emit('submit');
                break;
            }
        }
    }

    /**
     * Creates and initializes a terminal selection core.
     *
     * Validates the supplied configuration, initializes the internal selection
     * state, constructs the corresponding public item representations, and
     * subscribes the keyboard handler to the input capturer.
     *
     * Configuration properties are validated individually when supplied.
     * Optional properties that are omitted or explicitly set to `undefined`
     * retain their default values.
     *
     * The `choices` property is mandatory and must be an array of strings
     * containing at least two entries. The minimum collection size guarantees
     * that navigation always has another item to move to and that the initial
     * highlighted index can be initialized to a valid position.
     *
     * Each choice produces two corresponding representations:
     *
     * - An internal mutable item used by the controller.
     * - A frozen public item whose getters expose the current internal values.
     *
     * The first item is highlighted during initialization. No item is selected
     * automatically.
     *
     * The input handler is registered after successful configuration and item
     * initialization. This constructor does not acquire the input session.
     *
     * @param options - Configuration controlling alignment, selection behavior,
     * Escape-key handling, and the available choices.
     *
     * @throws {TypeError} If `options` is not a record.
     * @throws {TypeError} If a supplied configuration value has an invalid type.
     * @throws {Error} If a supplied configuration value is not supported.
     * @throws {TypeError} If `options.choices` is not an array of strings.
     * @throws {Error} If `options.choices` contains fewer than two entries.
     * @throws {SyntaxError} If the required `options.choices` property is missing.
     *
     * @since 1.0.4
     */
    constructor(options: TerminalSelectionCoreOptions) {
        if (!atomix.valueIs.record(options)) {
            throw new TypeError(`The terminal selection core expected the "options" argument to be a record, instead got ${typeof options}`);
        }

        const { SELECTION_ALIGNMENT, SELECTION_BEHAVIOR, ESCAPE_BEHAVIOR } = TerminalSelectionCore.consts;

        if (hasOwnProp(options, 'alignment') && options.alignment !== undefined) {
            const alignment = options.alignment;
            if (typeof alignment !== 'string') {
                throw new TypeError(`The terminal selection core expected "options.alignment" to be a string, instead got ${typeof alignment}`);
            }

            if (!SELECTION_ALIGNMENT.includes(alignment)) {
                throw new Error(`The terminal selection core expected "options.alignment" to be one of (${SELECTION_ALIGNMENT.join(', ')}), instead got "${alignment}"`);
            }

            this.#_alignment = alignment;
        }

        if (hasOwnProp(options, 'behavior') && options.behavior !== undefined) {
            const behavior = options.behavior;
            if (typeof behavior !== 'string') {
                throw new TypeError(`The terminal selection core expected "options.behavior" to be a string, instead got ${typeof behavior}`);
            }

            if (!SELECTION_BEHAVIOR.includes(behavior)) {
                throw new Error(`The terminal selection core expected "options.behavior" to be one of (${SELECTION_BEHAVIOR.join(', ')}), instead got "${behavior}"`);
            }

            this.#_behavior = behavior;
        }

        if (hasOwnProp(options, 'escapeBehavior') && options.escapeBehavior !== undefined) {
            const escapeBehavior = options.escapeBehavior;
            if (typeof escapeBehavior !== 'string') {
                throw new TypeError(`The terminal selection core expected "options.escapeBehavior" to be a string, instead got ${typeof escapeBehavior}`);
            }

            if (!ESCAPE_BEHAVIOR.includes(escapeBehavior)) {
                throw new Error(`The terminal selection core expected "options.behavior" to be one of (${ESCAPE_BEHAVIOR.join(', ')}), instead got "${escapeBehavior}"`);
            }

            this.#_escapeBehavior = escapeBehavior;
        }

        if (hasOwnProp(options, 'choices')) {
            const choices = options.choices;

            if (!Array.isArray(choices)) {
                throw new TypeError(`The terminal selection core expected "options.choices" to be an array, instead got ${typeof choices}`);
            }

            if (!choices.every(i => typeof i === 'string')) {
                throw new TypeError(`The terminal selection core expected "options.choices" to be an array of strings, instead got [${choices.join(', ')}]`)
            }

            if (choices.length === 0) {
                throw new Error(`The terminal selection core "options.choices" cannot be empty`);
            }

            if (choices.length === 1) {
                throw new Error(`The terminal selection core expected "options.choices" to contain at least two items, but got only one`);
            }

            for (const choice of choices) {
                const item: TerminalSelectionItem = {
                    id: choice,
                    selected: false,
                    highlighted: false
                }

                const readOnlyItem: TerminalSelectionOption = Object.freeze({
                    get id() { return item.id },
                    get selected() { return item.selected },
                    get highlighted() { return item.highlighted }
                });

                if (this.#_selections.highlighted === -1) {
                    this.#_selections.highlighted = this.#_selections.items.length;
                    item.highlighted = true;
                }

                this.#_selections.items.push(item);
                this.#_selections.publicItems.push(readOnlyItem);
            }
        } else {
            throw new SyntaxError('The terminal selection core is missing the required "options.choices" property.')
        }

        this.#_capturer.on('input', this.#_handler);
    }

    /**
     * Gets the configured navigation alignment.
     *
     * Returns the alignment selected during construction. The value determines
     * which directional keys are accepted by the keyboard handler.
     *
     * @returns The configured navigation alignment.
     *
     * @since 1.0.4
     */
    get alignment() { return this.#_alignment }

    /**
     * Gets the configured selection behavior.
     *
     * Returns the behavior selected during construction. The value determines
     * whether toggling an item replaces an existing selection or preserves
     * other selected items.
     *
     * @returns The configured selection behavior.
     *
     * @since 1.0.4
     */
    get behavior() { return this.#_behavior }

    /**
     * Gets the configured Escape-key behavior.
     *
     * Returns the behavior selected during construction, determining whether
     * Escape input results in a soft cancellation event.
     *
     * @returns The configured Escape-key behavior.
     *
     * @since 1.0.4
     */
    get escapeBehavior() { return this.#_escapeBehavior }

    /**
     * Gets the public representations of all available selection items.
     *
     * Returns a new array containing the existing frozen public item objects.
     * The array itself is a shallow copy, so modifying its structure does not
     * affect the core's internal collections.
     *
     * Each item is a live read-only representation backed by its corresponding
     * mutable internal item. Its `id`, `selected`, and `highlighted` getters
     * therefore always reflect the latest internal state, including changes
     * made after this getter was accessed.
     *
     * The returned objects cannot be used to mutate the selection state.
     * Consumers can use this collection to inspect item state and subscribe
     * to `change` events when they need to react to updates.
     *
     * @returns A shallow copy of the public selection item collection.
     *
     * @since 1.0.4
     */
    get choices(): Readonly<TerminalSelectionItem>[] { return [...this.#_selections.publicItems] }

    /**
     * Gets the input session associated with this selection core.
     *
     * Exposes the session owned by the underlying {@link KeyInputCapture}
     * instance so that the consuming feature can control input acquisition
     * and release.
     *
     * The core does not automatically acquire or release the session. This
     * separation allows the feature that owns the interaction to coordinate
     * input capture with its rendering and lifecycle.
     *
     * @returns The underlying keyboard input session.
     *
     * @since 1.0.4
     */
    get session() { return this.#_capturer.session }

    /**
     * Subscribes a handler to one of the selection core's events.
     *
     * Provides typed access to the events emitted by the core without exposing
     * its internal event emitter.
     *
     * Supported events:
     *
     * - `submit`: Emitted when Enter is pressed.
     * - `cancel`: Emitted when a supported cancellation key is pressed.
     *   Receives the cancellation type, distinguishing soft cancellation
     *   through Escape from hard cancellation through Ctrl+C.
     * - `change`: Emitted after the highlighted item or selected items change.
     *   Receives the change type identifying which part of the state was updated.
     *
     * Handlers are registered with the underlying event emitter. This method
     * does not return an unsubscribe function; consumers should use the
     * corresponding event-emitter removal API if they need to detach handlers.
     *
     * @typeParam E - Event name being subscribed to.
     * @param event - Name of the event to subscribe to.
     * @param handler - Handler invoked when the specified event is emitted.
     *
     * @since 1.0.4
     */
    on<E extends TerminalSelectionEvent>(event: E, handler: TerminalSelectionEvents[E]) {
        this.#_events.on<TerminalSelectionEvent>(event, handler);
    }

    /**
     * Provides operations for highlighting available choices.
     *
     * Operations are exposed as a grouped API so consumers can highlight an
     * item by a public identifier without directly manipulating selection
     * state or accessing the internal item collection.
     *
     * @since 1.0.4
     */
    readonly highlightChoice = {
        /**
         * Highlights the choice matching the supplied identifier.
         *
         * Searches the available choices for an item whose `id` matches `id`.
         * When a match is found, the corresponding item becomes highlighted and
         * a highlight `change` event is emitted.
         *
         * @param id - Identifier of the choice to highlight.
         * @returns `true` when the choice is found and highlighted, or `false`
         * if no choice matches the supplied identifier.
         *
         * @since 1.0.4
         */
        byId: (id: string): boolean => {
            const index = this.#_selections.items.findIndex(i => i.id === id);
            if (index === -1) { return false }

            this.#_controller.highlight.apply(index);
            return true;
        }
    }

    /**
     * Enumerates the supported selection configuration values and event
     * classification values.
     *
     * These collections serve as the runtime source of truth for configuration
     * validation and provide the literal types used by the corresponding
     * selection-related type definitions.
     *
     * Keeping the accepted values in one place prevents runtime validation
     * and compile-time unions from drifting apart.
     *
     * @since 1.0.4
     */
    static consts = {
        /**
         * Supported item navigation alignments.
         *
         * @internal
         * @since 1.0.4
         */
        SELECTION_ALIGNMENT: ['vertical', 'horizontal'],

        /**
         * Supported selection behaviors.
         *
         * @internal
         * @since 1.0.4
         */
        SELECTION_BEHAVIOR: ['single', 'multi'],

        /**
         * Supported Escape-key behaviors.
         *
         * @internal
         * @since 1.0.4
         */
        ESCAPE_BEHAVIOR: ['cancel', 'ignore'],

        /**
         * Change classifications emitted through the `change` event.
         *
         * @internal
         * @since 1.0.4
         */
        CHANGE_TYPE: ['selection', 'highlight'],

        /**
         * Cancellation classifications emitted through the `cancel` event.
         *
         * @internal
         * @since 1.0.4
         */
        CALCELLATION_TYPE: ['soft', 'hard']
    } as const
}

export default TerminalSelectionCore