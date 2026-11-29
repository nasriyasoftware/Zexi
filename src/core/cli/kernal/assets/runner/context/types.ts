import type CLICommand from "../../commands/core/assets/cli.command";
import type { AppRunner } from "../app.runner";
import type { AppRunnerContext } from "./runner.ctx";
import type { TokensPointer } from "./tokens.pointer";

/**
 * Runner Context Construction Input
 * ---------------------------------
 *
 * The input shape consumed by {@link AppRunnerContext}'s constructor to
 * initialize one runner invocation. Bundles the raw CLI token stream with the
 * root application command that owns the command tree being resolved.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * Produced once by {@link AppRunner}'s constructor (which snapshots
 * `process.argv.slice(2)` and binds the root application command) and passed
 * straight to `new AppRunnerContext(input)`. The context freezes `raw` in
 * place and reads `appCMD` as the stable root reference for the lifetime of
 * the invocation.
 *
 * ---------------------------------------------------------------------
 * 🔷 FIELD SEMANTICS
 * ---------------------------------------------------------------------
 *
 * - `raw` — the CLI argument tokens, excluding the executable and script
 *   path. Supplied as a mutable `string[]` but frozen immediately by the
 *   context constructor; downstream consumers see it as `readonly string[]`.
 *
 * - `appCMD` — the root application command of type `CLICommand<'static'>`.
 *   Carries the command tree and application-level `onRun` / `onSeen`
 *   handlers. Stable for the invocation's lifetime; delegator proxies do not
 *   replace it.
 *
 * @since 1.0.0
 */
export type AppRunnerCTXData = {
    /**
     * Raw CLI argument tokens, excluding the executable and script path.
     *
     * Supplied as a mutable `string[]` and frozen immediately by
     * {@link AppRunnerContext}'s constructor. Downstream consumers (the
     * shared {@link TokensPointer}, the {@link AppRunnerContext.raw} getter)
     * see the frozen `readonly string[]`.
     */
    raw: string[];

    /**
     * The root application command owning the command tree being resolved.
     *
     * Typed as `CLICommand<'static'>` because the root is always a
     * statically-declared command. Carries the application-level `onRun` and
     * `onSeen` handlers and is the top of the descent tree. Stable for the
     * invocation's lifetime; delegator proxies descend into their target
     * trees via `find()` without replacing this reference.
     */
    appCMD: CLICommand<'static'>;
}