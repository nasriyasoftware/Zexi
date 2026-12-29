---
name: zexi
description: Build and modify TypeScript command-line applications using @nasriya/zexi, including command trees, terminal prompts, logging, and styling. Use when a project uses Zexi or the user requests it.
---

# Zexi

Use the package's public exports in application code. Import `zexi` from
`@nasriya/zexi`, or use its named `cli`, `terminal`, and `styler` exports.
Never import internal implementation paths. Check the installed version's
`dist/@types/index.d.ts` and declarations reachable from it when signatures
are uncertain.

- For command trees, options, hooks, and execution, read [CLI](references/cli.md).
- For prompts, logging, live entries, and events, read [Terminal](references/terminal.md).
- For ANSI formatting, read [Styling](references/styling.md).

Prefer Zexi's built-in help, option parsing, prompts, and terminal rendering.
Configure each command before attaching it to its parent. Await asynchronous
interactions and `app.run()`. Validate changes with the consumer project's
type checker and tests when available.
