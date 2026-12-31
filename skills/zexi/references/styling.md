# ANSI styling

Use `zexi.styler` or the named `styler` export for terminal text.

```ts
import { styler, terminal } from '@nasriya/zexi';

const success = styler.format('Build complete', {
    color: 'green',
    style: ['bold', 'underline']
});
terminal.info(success);
const warning = styler.color('Warning', 'yellow');
const badge = styler.bgColor(' Ready ', 'blue');
const emphasized = styler.style('Important', 'bold');
const plain = styler.strip(success);
```

`format(text, options)` accepts `color`, `bgColor`, and `style`.
`style` can be one style or an array. Predefined colors include normal and
`bright-` variants. Use the installed declarations for exact accepted
color and style names and ANSI color values. `hasANSI(text)` checks for
ANSI sequences. `strip(text)` removes them.

`styler.compile()` converts Zexi format tags into ANSI sequences. Use
`<:color:green>`, `<:style:bold>`, `<:color-bg:blue>`, and `<:reset>`
with supported names. Pass `{ strict: true }` when invalid tags should
be rejected. Check the installed declarations for supported tags.

Styling returns strings. Pass them to terminal APIs as values. Do not
write cursor-control sequences to manage live output. Use the log option
`ansi: false` to omit renderer styling while preserving ANSI sequences in
the input. Complete printed lines may still contain other styling.
