# CLI

Use `zexi.cli` or the named `cli` export for command-line applications.
Create the root with `createApp(name, description?)` and commands with
`createCommand(name, { isDynamic?: boolean })`. Commands are static by
default. Configure each child and its descendants before attaching it with
`.command(child)`, which finalizes the child. Attach one child per call.

## A complete command tree

```ts
import zexi from '@nasriya/zexi';

const app = zexi.cli.createApp('project', 'Project tools');
const builds = zexi.cli.createCommand('builds').description('Manage builds');
const run = zexi.cli.createCommand('run', { isDynamic: true })
    .description('Run a build')
    .aliases('r')
    .option({ name: 'production', abbrev: 'p', dataType: 'boolean', defaultValue: false })
    .option({ name: 'output', abbrev: 'o', dataType: 'string' })
    .use((ctx, terminate) => {
        if (!ctx.options.get('output')) {
            terminate({ ok: false, reason: 'user_error', message: 'Specify --output' });
        }
    })
    .action(ctx => {
        const production = ctx.options.get('production');
        zexi.terminal.info({ production, output: ctx.options.get('output') });
        return { built: true };
    });

builds.command(run);
app.command(builds);
const result = await app.run();
```

Run with `project builds run --output dist -p` through the application's
actual executable. `run()` uses the process arguments. Built-in `--help` and
`-h` intercept normal execution.

## Resolution and options

Static commands own children and proxies. Dynamic commands are endpoints
that collect remaining ordinary tokens as loose arguments. Declared options
continue to be recognized until `--`. Tokens after `--` are positional input.
Use the context's declared option names to read values, rather than parsing
`process.argv` again. Inspect the installed context declarations for positional
argument access and the exact option value types.

Supported option data types are `string`, `number`, `boolean`, and `date`.
Defaults must match the declared type. Long options accept `--output dist`
and `--output=dist`. Short options support grouped flags and attached values
such as `-odist`. A boolean option can be negated with `--no-name`.
When both a long name and abbreviation are supplied for the same option,
the long name wins. Repeated uses of the same spelling use the last value.

Parsing proceeds along the command path using each current command's
declarations. Put an option on the command that must recognize it at that
position. Values accumulate in the context. A child redeclaring the same
canonical name can replace the ancestor value, including with its default.
Names and abbreviations must be unique within a command. An abbreviation
alone does not determine the context key.

Command handlers receive a snapshot for that command's depth. Read
`ctx.path` for the resolved words, `ctx.cmd` for the joined path, and
`ctx.raw` for the original argument tokens. `ctx.args.loose` contains
ordinary dynamic-command arguments, `ctx.args.positional` contains tokens
after `--`, and `ctx.args.all` combines them in that order.

`ctx.options.get(name)` returns the value and throws if the name is absent.
Use `ctx.options.has(name)` for optional lookups and `ctx.options.list()`
for an array of canonical `{ key, value }` pairs. Check or narrow the
returned value's type before using it as a specific TypeScript type.

## Lifecycle and composition

- `app.onRun(handler)` runs when the application root is encountered,
  including invocations selecting a nested command. Its context uses
  `options` as a record, unlike the command handler's `options.get()`.
- `command.onSeen(handler)` runs when the command is encountered during
  resolution. Use it for path-specific initialization.
- `.use(handler)` and `.middleware(handler)` register middleware before
  the executable action. Call `terminate(...)` to stop execution.
- `.action(handler)` belongs to the final executable command. Only one
  action executes per invocation. Its return value becomes the resolved
  value of `app.run()`, which can also be undefined.

```ts
import { cli } from '@nasriya/zexi';

const app = cli.createApp('main');
const tools = cli.createApp('tools');
tools.command(cli.createCommand('list').action(() => ['one', 'two']));
app.proxy(cli.createProxy(tools)); // main tools list
await app.run();
```

A delegator proxy exposes the target application's root and runs its
`onRun()` when encountered. A dispatcher created with
`cli.createProxy(tools, 'dispatcher')` exposes the target's top-level commands
directly under the receiving static command and does not run the target's
`onRun()`. Attach proxies with `.proxy()`, not `.command()`.

## Common mistakes

Do not attach a command and then try to configure it. Do not add children to
a dynamic command or an action to a delegator. Use `onSeen` for behavior
needed along the path and `action` for the selected endpoint. Read the
installed declarations for exact handler and option types.
