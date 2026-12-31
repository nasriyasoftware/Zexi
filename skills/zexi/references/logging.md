# Structured logging and events

```ts
import { terminal } from '@nasriya/zexi';

const received = new Promise<void>(resolve => {
    terminal.events.once('log', event => {
        // Send only the fields appropriate for the destination.
        consume(event.level, event.value.serialized);
        resolve();
    });
});
terminal.info({ task: 'build', duration: 42 }, { print: false, ansi: false });
await received;

function consume(level: string, serialized: string) {
    // Replace with the application's log sink.
    void level;
    void serialized;
}
```

`debug`, `info`, `warn`, `error`, and `fatal` accept JavaScript values and
return void. They initiate event delivery and schedule printing without
waiting for completion. A configured `logLevel` controls printing and
does not suppress events. `print: false` suppresses printing for that call.
Error and fatal output use stderr when printed.

`terminal.events.on('log.info', handler)` observes a specific level.
The level-specific event is emitted before the general `log` event.
`on()` and `once()` return unsubscribe functions. `clear` reports managed
screen clears. Events do not observe arbitrary stdout writes or prompt input.
Avoid logging recursively from a log listener.

## Representations

- `event.value.original` is the captured JavaScript value.
- `event.value.serialized` is the compact canonical representation.
- `event.value.printable` is the human-facing rendering, potentially styled.
- `event.trace` is present when tracing was requested with `trace: true`.

Use `serialized` for machine-oriented consumers. Inspect the actual value
before assuming it is a JSON object or that it matches the printable text.
Maps, sets, errors, bigint, typed arrays, symbols and other special values
can use tagged `$codec` / `$kind` / `$payload` envelopes. Function names and
symbols are descriptive representations. Undefined object properties are
omitted, while holes and undefined array slots have distinct envelopes.
Negative zero renders as zero. Circular references can throw. Avoid assuming
lossless reconstruction of arbitrary values or identical output across
runtimes with different stack traces.

The default printable target for debug is `debug` and for other levels is
`json`. Override with `target` when appropriate. `ansi: false` disables
renderer styling and preserves ANSI sequences in the input. Metadata, severity styling, and traces can still
contain ANSI. The serialized representation is unaffected by this option.
