/**
 * Cursor for walking a raw CLI token sequence.
 *
 * The pointer stores the last-consumed token index rather than the next index.
 * It begins at `-1`, so the first token is at `index + 1`. Calling {@link next}
 * advances the cursor; {@link peek} and {@link remaining} inspect tokens after
 * the cursor without changing it.
 *
 * The token array is retained by reference and is not copied or frozen here.
 * The runner context is responsible for controlling mutations to the argv
 * array shared with the parser.
 *
 * @module runner/context/tokens.pointer
 * @since 1.0.0
 */
export class TokensPointer {
    /** Raw tokens traversed by this cursor. */
    readonly #_tokens: readonly string[];

    /**
     * Index of the most recently consumed token.
     *
     * `-1` means that no token has been consumed yet. An ordinary word exposed
     * by the parser as pending has already advanced this index and is therefore
     * not included in {@link remaining}.
     */
    #_index = -1;

    /**
     * Creates a cursor over the supplied token sequence.
     *
     * The array is not cloned or frozen; callers that require an immutable
     * invocation snapshot must provide one.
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
     * This method does not advance the pointer.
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
     * The index changes only when a token is available. Calling this method at
     * the end of the sequence returns `undefined` and leaves the index
     * unchanged.
     *
     * @returns The consumed token, or `undefined` when the sequence is exhausted.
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
     * would consume.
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
     * Tokens already consumed by the parser are excluded. In particular, if a
     * command word is held separately as the parser's pending word, callers
     * must include that word themselves when constructing a dynamic command's
     * full argument list.
     *
     * The returned array can be changed without affecting this pointer's token
     * sequence or cursor position.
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
     * The value is `-1` before the first token is consumed.
     *
     * @returns The last-consumed token index.
     * @since 1.0.0
     */
    get index(): number {
        return this.#_index;
    }
}

export default TokensPointer;