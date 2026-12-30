# Interactive input

All interaction methods return promises. Use `terminal.interactions` and
await the result. Handle cancellation separately from a submitted empty
string or a negative confirmation.

## Prompt and validation

```ts
import { terminal } from '@nasriya/zexi';

const port = await terminal.interactions.prompt({
    message: 'Port: ',
    escapeBehavior: 'cancel',
    onCustomValidation: (value, reject) => {
        const port = Number(value);
        if (!/^\d+$/.test(value) || !Number.isInteger(port) || port > 65535) {
            reject('Enter an integer from 0 to 65535.');
        }
    }
});
if (port === null) {
    terminal.info('Cancelled');
} else {
    terminal.info({ port: Number(port) });
}
```

Validation may return a promise. Call the supplied `reject(message)` to
keep the prompt active and show a validation message. A thrown or rejected
validation is treated as invalid. For asynchronous checks, avoid exposing
secrets in messages or logs.

`privacy` accepts `visible`, `password` (masked), or `hidden`. These control
display while typing; the returned value remains available to the caller.
Never log a secret inadvertently. Prompt `escapeBehavior` supports `cancel`,
`reset`, and `ignore`. `timeoutAfter` is an inactivity timeout in milliseconds,
at least 1000. Check the installed declarations for version-specific options
and rejection behavior. Ctrl+C can cancel the interaction.

An existing entry can be supplied through `entry`. Its template must include
an `input` parameter. The caller owns that entry's lifecycle.

## Confirm and select

```ts
import { terminal } from '@nasriya/zexi';

const confirmed = await terminal.interactions.confirm('Continue?');
if (confirmed === true) {
    const result = await terminal.interactions.select({
        message: 'Choose a target',
        choices: [
            { id: 'dev', label: 'Development' },
            { id: 'prod', label: 'Production' }
        ]
    });
    if (result.status === 'success') {
        terminal.info(result.selected.map(choice => choice.id));
    }
}
```

`confirm()` returns `true`, `false`, or `null`. `confirmInline()` provides an
inline yes/no prompt. Selection returns a discriminated result. On success,
`selected` is an array even for a single selection. On cancellation, inspect
`status` and the cancellation `type`. Selection supports `behavior: 'multi'`
and `alignment: 'horizontal'`. Selection timeouts reject the promise, so
handle rejection where timeouts are configured. Inspect the installed types
for exact confirmation and selection options.
