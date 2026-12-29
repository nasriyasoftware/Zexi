# CLI

```ts
import zexi from '@nasriya/zexi';

const app = zexi.cli.createApp('my-cli', 'Project tools');
const build = zexi.cli.createCommand('build', { isDynamic: true })
    .description('Build the project')
    .aliases('b')
    .option({ name: 'production', abbrev: 'p', dataType: 'boolean', defaultValue: false })
    .action(ctx => {
        const production = ctx.options.get('production');
        zexi.terminal.info(production ? 'Building for production' : 'Building');
    });

app.command(build);
await app.run();
```

Static commands can contain subcommands. Dynamic commands accept loose
arguments and declared options, and cannot contain subcommands. Build the
tree from the leaves up because attaching a command finalizes it. Options
are parsed along the resolved path and accumulated by canonical name. A
child redeclaration can replace the ancestor's value, including with a default.
`--` stops option and command interpretation. Built-in `--help` and `-h`
intercept execution automatically.

Use `app.onRun()` for application-level behavior on every invocation,
`.onSeen()` for command encounter behavior, `.use()` or `.middleware()` for
pre-action processing, and `.action()` for the final executable command.
Only the final command's action runs. Middleware receives `(ctx, terminate)`.
`terminate({ ok: false, reason: 'user_error', message: 'Missing value' })`
stops execution. The value returned by the action is the result of `run()`.

Use `zexi.cli.createProxy(otherApp)` with `.proxy()` to expose another
application under its root name. A `'dispatcher'` proxy exposes the target's
top-level commands directly and skips its `onRun()` handler.
