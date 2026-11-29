import type { AppRunnerContext } from "./runner.ctx";

/**
 * Token Stream Cursor
 * -------------------
 *
 * A forward-only cursor over a raw CLI token sequence, shared between the
 * runner and the incremental token parser to coordinate position without
 * either side keeping its own index.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * The pointer is the single source of truth for traversal position over the
 * frozen argv snapshot owned by {@link AppRunnerContext}. The parser advances
 * it as it consumes option tokens, option values, command words, and
 * post-break arguments; the runner reads its state to coordinate descent and
 * to build dynamic-command argument lists.
 *
 * ---------------------------------------------------------------------
 * 🔷 INDEX MODEL
 * ---------------------------------------------------------------------
 *
 * The pointer stores the index of the most recently consumed token, not the
 * next index. It begins at `-1`, so the first token lives at `index + 1`.
 *
 * This convention makes "what has been consumed" the primary state, which
 * matches the parser's pending-word model: a command word held separately as
 * pending has already advanced the index and is therefore excluded from
 * {@link TokensPointer.remaining}.
 *
 * ---------------------------------------------------------------------
 * 🔷 TOKEN ARRAY OWNERSHIP
 * ---------------------------------------------------------------------
 *
 * The token array is retained by reference and is NOT copied or frozen here.
 * {@link AppRunnerContext}'s constructor freezes the raw argv before
 * constructing the pointer, so in practice the cursor walks a frozen array;
 * but this class does not enforce that invariant itself.
 *
 * ---------------------------------------------------------------------
 * 🔷 NON-ADVANCING INSPECTION
 * ---------------------------------------------------------------------
 *
 * {@link TokensPointer.peek} and {@link TokensPointer.remaining} inspect
 * tokens after the cursor without changing it. {@link TokensPointer.hasNext}
 * reports whether another token is available. Only {@link TokensPointer.next}
 * advances the cursor.
 *
 * ---------------------------------------------------------------------
 * 🔷 EXHAUSTION SEMANTICS
 * ---------------------------------------------------------------------
 *
 * Calling {@link TokensPointer.next} at the end of the sequence returns
 * `undefined` and leaves the index unchanged, so the cursor is idempotent at
 * the boundary and never throws on over-read.
 *
 * @since 1.0.0
 */
export class TokensPointer {
    /**
     * Raw tokens traversed by this cursor.
     *
     * Retained by reference, not copied. In practice this array is frozen by
     * {@link AppRunnerContext} before the pointer is constructed, but this
     * class does not enforce immutability of the source itself.
     *
     * @since 1.0.0
     */
    readonly #_tokens: readonly string[];

    /**
     * Index of the most recently consumed token.
     *
     * `-1` means no token has been consumed yet, so the first token lives at
     * `index + 1`. An ordinary word exposed by the parser as pending has
     * already advanced this index and is therefore not included in
     * {@link TokensPointer.remaining}.
     *
     * @since 1.0.0
     */
    #_index = -1;

    /**
     * Creates a cursor over the supplied token sequence.
     *
     * The array is not cloned or frozen; callers that require an immutable
     * invocation snapshot must provide one. In practice {@link AppRunnerContext}
     * freezes `process.argv.slice(2)` before constructing the pointer.
     *
     * @param tokens Raw CLI tokens in their original order.
     * @since 1.0.0
     */
    constructor(tokens: readonly string[]) {
        this.#_tokens = tokens;
    }

    /**
     * Checks whether a token exists after the current cursor position.
     *
     * Does not advance the pointer. Equivalent to `peek() !== undefined` but
     * avoids constructing the return value.
     *
     * @returns `true` if {@link next} can consume another token.
     * @since 1.0.0
     */
    hasNext(): boolean {
        return this.#_index + 1 < this.#_tokens.length;
    }

    /**
     * Advances the cursor and returns the next token.
     *
     * ---------------------------------------------------------------------
     * 🔷 ADVANCEMENT RULE
     * ---------------------------------------------------------------------
     *
     * The index changes only when a token is available. Calling this method at
     * the end of the sequence returns `undefined` and leaves the index
     * unchanged, so repeated calls at the boundary are idempotent and never
     * throw.
     *
     * @returns The consumed token, or `undefined` when the sequence is
     * exhausted.
     * @since 1.0.0
     */
    next(): string | undefined {
        if (!this.hasNext()) { return }

        this.#_index++;
        return this.#_tokens[this.#_index];
    }

    /**
     * Reads the next token without advancing the cursor.
     *
     * The returned token is the same token that a subsequent {@link next} call
     * would consume. Returns `undefined` when the sequence is exhausted.
     *
     * @returns The next token, or `undefined` when the sequence is exhausted.
     * @since 1.0.0
     */
    peek(): string | undefined {
        return this.#_tokens[this.#_index + 1];
    }

    /**
     * Returns a copy of the tokens after the current cursor position.
     *
     * ---------------------------------------------------------------------
     * 🔷 EXCLUSION MODEL
     * ---------------------------------------------------------------------
     *
     * Tokens already consumed by the parser are excluded. In particular, if a
     * command word is held separately as the parser's pending word, callers
     * must include that word themselves when constructing a dynamic command's
     * full argument list.
     *
     * ---------------------------------------------------------------------
     * 🔷 OWNERSHIP
     * ---------------------------------------------------------------------
     *
     * The returned array is a shallow copy and can be mutated without
     * affecting this pointer's token sequence or cursor position.
     *
     * @returns A shallow copy of the unconsumed token suffix.
     * @since 1.0.0
     */
    remaining(): string[] {
        return this.#_tokens.slice(this.#_index + 1);
    }

    /**
     * Gets the index of the most recently consumed token.
     *
     * The value is `-1` before the first token is consumed, `0` after the
     * first token, and so on. Useful for diagnostics and for asserting
     * traversal progress in tests.
     *
     * @returns The last-consumed token index.
     * @since 1.0.0
     */
    get index(): number {
        return this.#_index;
    }
}

export default TokensPointer;