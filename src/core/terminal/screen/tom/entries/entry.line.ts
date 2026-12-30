import { terminalTextWidth } from "./terminal.text";

/**
 * One wrapped line in the terminal object model's logical screen sequence.
 *
 * An `EntryLine` is a derived record created by the entry-lines controller
 * for one portion of a cell's rendered value. It carries the owning entry's
 * stable identity, the line's text, its one-based logical line number, and a
 * cached per-code-unit width estimate. The line object does not write to the
 * terminal or decide where it is visible; the entry manager assigns logical
 * positions and the viewport maps those positions onto terminal rows.
 *
 * ---------------------------------------------------------------------
 * 🔷 LINE IDENTITY AND NUMBERING
 * ---------------------------------------------------------------------
 *
 * All lines generated from the same entry share its symbol identity. The
 * `number` property is global to the complete managed screen sequence rather
 * than local to the owning entry. Reflow and entry insertions or removals may
 * change this number while preserving the line object's identity and text.
 *
 * ---------------------------------------------------------------------
 * 🔷 WIDTH ESTIMATE
 * ---------------------------------------------------------------------
 *
 * Width is computed once in visible terminal columns, ignoring ANSI
 * sequences and estimating Unicode grapheme widths. Entry wrapping uses
 * the same measurement rules.
 *
 * @internal This is an implementation record used by TOM and is not public API.
 * @since 1.0.0
 */
class EntryLine {
    /**
     * Stable symbol identity of the entry that generated this line.
     *
     * The identity remains the same for every line produced from one entry and
     * is used to associate derived lines with their owning entry after reflow.
     *
     * @internal
     * @since 1.0.0
     */
    readonly #_entryId: symbol;

    /**
     * Text assigned to this logical line when the line object was created.
     *
     * Line text is immutable after construction; a content update creates a
     * new set of line objects through the entry line controller.
     *
     * @internal
     * @since 1.0.0
     */
    #_text: string;

    /**
     * Cached width estimate calculated for the line's initial text.
     *
     * The value is retained for cursor placement and is not recomputed
     * when the line number changes.
     *
     * @internal
     * @since 1.0.0
     */
    #_width: number;

    /**
     * One-based logical line number within the complete managed screen sequence.
     *
     * This is not a zero-based terminal row. The viewport translates it to a
     * terminal row using its current logical and physical origins.
     *
     * @internal
     * @since 1.0.0
     */
    #_number: number = 1;

    /**
     * Creates a line for one entry and calculates its cached width estimate.
     *
     * The supplied line number is stored as-is; callers are responsible for
     * providing the positive one-based number appropriate to the entry. Width
     * is computed once using numeric thresholds for code units read from the
     * original string at indexes selected by the ANSI-stripped string length.
     * Styled prefixes can therefore skew the estimate; see the class
     * documentation for the measurement limitations.
     *
     * @param entryId - Stable identity of the owning entry.
     * @param meta - Initial text and one-based logical line number.
     *
     * @internal
     * @since 1.0.0
     */
    constructor(entryId: symbol, meta: { text: string, number: number }) {
        this.#_entryId = entryId;
        this.#_number = meta.number;
        this.#_text = meta.text;
        this.#_width = terminalTextWidth(meta.text);
    }

    /**
     * Returns the stable identity of the line's owning entry.
     *
     * @returns The entry's stable symbol identity.
     *
     * @internal
     * @since 1.0.0
     */
    get entryId() { return this.#_entryId; }

    /**
     * Returns the cached width estimate, not a terminal-cell display width.
     *
     * @returns The width estimate calculated from the line's initial text.
     *
     * @internal
     * @since 1.0.0
     */
    get width() { return this.#_width; }

    /**
     * Returns the text assigned when this line was created.
     *
     * @returns The immutable text content of this line object.
     *
     * @internal
     * @since 1.0.0
     */
    get text() { return this.#_text; }

    /**
     * Returns the current one-based logical line number.
     *
     * @returns The line number in the complete logical screen sequence.
     *
     * @internal
     * @since 1.0.0
     */
    get number() { return this.#_number; }

    /**
     * Changes the global logical line number without changing line content.
     *
     * The entry uses this when its start position changes or when preceding
     * entries gain or lose wrapped lines. Only values greater than zero are
     * rejected; this method does not verify that the value is an integer.
     *
     * @param value - New logical line number; expected to be a positive integer.
     * @throws Error if `value` is zero or negative.
     *
     * @internal
     * @since 1.0.0
     */
    changeNumber(value: number) {
        if (value <= 0) {
            throw new Error(`Invariant violation: Entry line number must be greater than 0, but got ${value}.`);
        }

        this.#_number = value;
    }
}

export default EntryLine;
