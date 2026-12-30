const ansiPattern = /\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\))/g;
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const reset = '\x1b[0m';

/** Returns the approximate terminal columns occupied by one grapheme. */
function graphemeWidth(grapheme: string): number {
    if (/^[\p{Mark}\p{Cf}\p{Cc}]*$/u.test(grapheme)) return 0;
    if (/\p{Emoji_Presentation}|\uFE0F|\u20E3/u.test(grapheme)) return 2;
    const code = grapheme.codePointAt(0)!;
    return code >= 0x1100 && (
        code <= 0x115f || code === 0x2329 || code === 0x232a ||
        (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
        (code >= 0xac00 && code <= 0xd7a3) ||
        (code >= 0xf900 && code <= 0xfaff) ||
        (code >= 0xfe10 && code <= 0xfe19) ||
        (code >= 0xfe30 && code <= 0xfe6f) ||
        (code >= 0xff01 && code <= 0xff60) ||
        (code >= 0xffe0 && code <= 0xffe6) ||
        (code >= 0x1b000 && code <= 0x1b2ff) ||
        (code >= 0x20000 && code <= 0x3fffd)
    ) ? 2 : 1;
}

/** Measures visible columns, ignoring terminal escape sequences. */
export function terminalTextWidth(text: string): number {
    let width = 0;
    for (const { segment } of segmenter.segment(text.replace(ansiPattern, ''))) {
        width += graphemeWidth(segment);
    }
    return width;
}

/**
 * Wraps text at terminal column boundaries without splitting escapes or
 * graphemes. SGR styling is restored on each independently rendered row.
 */
export function wrapTerminalText(text: string, width: number): string[] {
    const limit = Number.isFinite(width) ? Math.max(1, Math.floor(width)) : 1;
    const rows: string[] = [];
    let row = '';
    let columns = 0;
    let style = '';

    const finishRow = () => {
        rows.push(row + (style ? reset : ''));
        row = style;
        columns = 0;
    };

    const appendText = (part: string) => {
        for (const { segment } of segmenter.segment(part)) {
            if (segment === '\n' || segment === '\r\n') {
                finishRow();
                continue;
            }
            if (segment === '\t') {
                const spaces = 8 - columns % 8;
                for (let i = 0; i < spaces; i++) {
                    if (columns >= limit) finishRow();
                    row += ' ';
                    columns++;
                }
                continue;
            }
            const size = graphemeWidth(segment);
            if (columns > 0 && columns + size > limit) finishRow();
            row += segment;
            columns += size;
        }
    };

    let offset = 0;
    for (const match of text.matchAll(ansiPattern)) {
        appendText(text.slice(offset, match.index));
        const escape = match[0];
        row += escape;
        if (/^\x1b\[[0-9;:]*m$/.test(escape)) {
            if (escape === reset || escape === '\x1b[m') style = '';
            else style += escape;
        }
        offset = match.index + escape.length;
    }
    appendText(text.slice(offset));
    rows.push(row + (style ? reset : ''));
    return rows;
}
