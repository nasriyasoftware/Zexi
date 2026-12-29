# Terminal

```ts
import { terminal } from '@nasriya/zexi';

terminal.info('Starting');
const name = await terminal.interactions.prompt({ message: 'Name: ' });
if (name !== null) terminal.info(`Hello, ${name}`);
const confirmed = await terminal.interactions.confirm('Continue?');
if (confirmed === true) terminal.info('Confirmed');
```

`debug`, `info`, `warn`, `error`, and `fatal` return void and schedule
output. Error and fatal use stderr when enabled. Use `terminal.drain()` to
await queued terminal work when necessary. The `ansi: false` log option
controls the printable value and does not guarantee an entirely ANSI-free line.

Prompts return `string | null`; an empty string is a valid submission.
Confirmation can return `true`, `false`, or `null`. Selection returns a
status object, and successful selections contain an array:

```ts
const result = await terminal.interactions.select({
    message: 'Choose a target',
    choices: [{ id: 'dev', label: 'Development' }, { id: 'prod', label: 'Production' }]
});
if (result.status === 'success') terminal.info(result.selected[0].id);
```

Check the installed declarations for timeout and cancellation behavior.
For live output, await `terminal.interactions.createEntry()` and update the
returned entry. Prefer ordinary logging for redirected or CI output.

Subscribe with `terminal.events.on('log', handler)` and call the returned
unsubscribe function when finished. Events cover Zexi logs and screen clears,
not arbitrary writes or prompt input. The event system is shared across
terminal instances. `terminal.with(options)` creates another configured
terminal interface. `terminal.clear()` schedules a managed screen clear.
