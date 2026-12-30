---
name: zexi
description: Build, review, and modify Node.js or TypeScript applications using @nasriya/zexi for CLI command trees and argument parsing, structured logging, interactive prompts, live terminal output, screen operations, and ANSI styling. Use when the project uses Zexi or the user requests it.
---

# Zexi

Use Zexi's public API for the requested terminal or CLI work. The terminal API
works independently of the CLI. Prefer its integrated facilities when they
cover the requirement. Respect an application's existing architecture and
introduce other dependencies only when the requested behavior falls outside
Zexi's capabilities.

## Choose the relevant reference

- [CLI](references/cli.md) covers command trees, options, hooks, middleware,
  proxies, execution, and common mistakes.
- [Terminal](references/terminal.md) covers dynamic entries, screen behavior,
  and terminal instance configuration.
- [Interactions](references/interactions.md) covers prompts, validation,
  confirmations, selections, cancellation, and timeouts.
- [Logging](references/logging.md) covers log options, events, and value
  representations.
- [Styling](references/styling.md) covers ANSI formatting and compilation.

## Work with the installed version

Import from `@nasriya/zexi` using the default `zexi` export or named
`cli`, `terminal`, and `styler` exports. Do not import internal modules.

Check the installed package version and its `dist/@types/index.d.ts` and
reachable declarations when a signature or option is uncertain. Follow the
public export types into their declaration files for lookup only. Examples
may differ across versions. Do not invent methods or use repository-internal
paths in application code.

Use the references for semantics and examples, then type-check and run the
consumer's relevant tests when available. Handle asynchronous cancellation
and errors where appropriate. Avoid interactive prompts in unattended runs
unless the application explicitly supports that workflow.
