# Styling

```ts
import { styler } from '@nasriya/zexi';

const success = styler.format('Done', { color: 'green', style: 'bold' });
const warning = styler.color('Warning', 'yellow');
const plain = styler.strip(success);
```

`styler` also exposes `bgColor`, `style`, `hasANSI`, and `compile`.
Check the installed declarations for supported colors, styles, and tags.
Use Zexi styling for terminal text when needed.
