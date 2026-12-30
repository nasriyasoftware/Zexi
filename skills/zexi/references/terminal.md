# Terminal

Use `zexi.terminal` or the named `terminal` export for logging, interactive
entries, and screen operations. No CLI application is required.

## Live entries

```ts
import { terminal } from '@nasriya/zexi';

const progress = await terminal.interactions.createEntry({
    template: 'Progress: ${value}%',
    params: { value: 0 }
});
try {
    progress.updateParams({ value: 50 });
    progress.updateParams({ value: 100 });
    progress.update('Complete');
} finally {
    progress.finalize();
}
await terminal.drain();
```

Creation is asynchronous and can reject if screen initialization fails.
Await it before updating the returned cell. A direct value can be passed as
`{ value: 'Loading...' }`. Use `updateParams()` for template parameters and
`update()` for replacement text. `finalize()` makes the entry final;
`remove()` removes it. Choose the lifecycle appropriate to the UI and clean
up entries when work ends or fails. Entry creation does not log by default.
The second argument can opt in with `{ log: true, level: 'info' }`.

## Screen and queues

`terminal.clear()` schedules a screen clear from the screen origin and emits
a clear event when processed. It can remove output predating Zexi's entries.
Screen initialization may query cursor position and use an alternate screen
when position cannot be established safely. Avoid manually manipulating
cursor sequences or writing around the managed screen.

Logging methods and `clear()` return void. Use `await terminal.drain()` when
queued terminal work must finish before proceeding or exiting. Interactive
operations need an appropriate terminal. For redirected or CI output prefer
ordinary logging and consider `{ print: false }` with log events for
machine consumers. Check the installed API for terminal capabilities.

## Independent configurations

```ts
import { terminal } from '@nasriya/zexi';

const verbose = terminal.with({ logLevel: 'debug', includeMetadata: true });
const quiet = terminal.with({ logLevel: 'warn' });
verbose.debug('Diagnostics');
quiet.warn('Check configuration');
```

Instances have independent logging settings and share the screen and event
system. A listener on one instance can receive another instance's events.
See [Logging](logging.md) for event semantics and
[Interactions](interactions.md) for input.
