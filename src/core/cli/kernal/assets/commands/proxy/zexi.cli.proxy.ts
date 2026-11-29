
import ZexiApp from "../../app/app";
import { CLI_PROXY_TYPES, CLIProxyType } from "./types";

/**
 * Zexi CLI Proxy
 * --------------
 *
 * Represents a proxy to another {@link ZexiApp} instance.
 *
 * A `ZexiCLIProxy` allows an existing CLI application to be incorporated
 * into another command structure through the CLI's proxy integration
 * mechanism.
 *
 * Consumers should create proxy instances through the public CLI factory:
 * {@link cli.createProxy}.
 *
 * ---------------------------------------------------------------------
 * 🔷 ROLE
 * ---------------------------------------------------------------------
 *
 * A proxy connects an existing CLI application to another command
 * hierarchy.
 *
 * It identifies:
 *
 * - the application to be incorporated
 * - the integration strategy to apply when incorporating that application
 *
 * The proxy itself is a configuration object. It does not independently
 * register commands, resolve input, or execute the proxied application.
 * Those responsibilities belong to the CLI infrastructure that consumes it.
 *
 * ---------------------------------------------------------------------
 * 🔷 PUBLIC CREATION
 * ---------------------------------------------------------------------
 *
 * Proxies are created through the package's public `cli` factory.
 *
 * The factory is available through either supported import style:
 *
 * ```ts
 * import { cli } from '@nasriya/zexi';
 *
 * const proxy = cli.createProxy(app);
 * ```
 *
 * Or through the default package export:
 *
 * ```ts
 * import zexi from '@nasriya/zexi';
 *
 * const proxy = zexi.cli.createProxy(app);
 * ```
 *
 * The factory accepts the application and an optional proxy type:
 *
 * ```ts
 * const proxy = cli.createProxy(app, 'dispatcher');
 * ```
 *
 * When the type is omitted, `'delegator'` is used.
 *
 * Direct construction with `new ZexiCLIProxy()` is an implementation-level
 * operation and is not the documented consumer-facing creation workflow.
 *
 * ---------------------------------------------------------------------
 * 🔷 PROXY TYPES
 * ---------------------------------------------------------------------
 *
 * A proxy supports the types defined by {@link CLIProxyType}:
 *
 * - `'delegator'` — identifies a proxy using the delegator integration
 *   behavior.
 *
 * - `'dispatcher'` — identifies a proxy using the dispatcher integration
 *   behavior.
 *
 * The available values are defined by {@link CLI_PROXY_TYPES}.
 *
 * The selected type is retained by the proxy and interpreted by the CLI
 * infrastructure when the proxy is incorporated into a command structure.
 *
 * ---------------------------------------------------------------------
 * 🔷 COMMAND INTEGRATION
 * ---------------------------------------------------------------------
 *
 * A proxy is attached to a static command through its `proxy()` method:
 *
 * ```ts
 * const root = cli.createCommand('tools');
 * const proxy = cli.createProxy(app);
 *
 * root.proxy(proxy);
 * ```
 *
 * This allows the receiving command structure to incorporate the proxied
 * application's CLI functionality according to the selected proxy type.
 *
 * A proxy is not itself a command and should not be passed to the ordinary
 * `command()` method.
 *
 * ---------------------------------------------------------------------
 * 🔷 READ-ONLY ACCESS
 * ---------------------------------------------------------------------
 *
 * The proxy exposes two read-only properties:
 *
 * - {@link app} — the application associated with the proxy.
 * - {@link type} — the selected proxy integration type.
 *
 * Both values are fixed when the proxy is created. The public API provides
 * no setters or methods for replacing the application or changing the type.
 *
 * ---------------------------------------------------------------------
 * 🔷 VALIDATION
 * ---------------------------------------------------------------------
 *
 * The constructor validates the values supplied by the CLI factory:
 *
 * 1. The application must be an instance of {@link ZexiApp}.
 * 2. The proxy type must be a string.
 * 3. The proxy type must be included in {@link CLI_PROXY_TYPES}.
 *
 * Invalid values cause a {@link TypeError}.
 *
 * ---------------------------------------------------------------------
 * 🔷 IMPLEMENTATION NOTES
 * ---------------------------------------------------------------------
 *
 * - Each proxy references exactly one {@link ZexiApp} instance.
 * - The application is retained by reference, not cloned.
 * - Each proxy has exactly one integration type.
 * - The default integration type is `'delegator'`.
 * - Both values are stored in JavaScript private fields.
 * - The public getters expose the stored values without allowing reassignment.
 * - Proxy execution and integration behavior are implemented by the CLI
 *   infrastructure, not by this class.
 * - The public creation workflow is {@link cli.createProxy}; the constructor
 *   is used internally by that factory.
 *
 * @since 1.0.0
 */
export class ZexiCLIProxy {
    /**
     * The application associated with this proxy.
     *
     * Retained by reference and exposed through the public {@link app}
     * getter.
     *
     * @type {ZexiApp}
     */
    readonly #_app: ZexiApp;

    /**
     * The integration type assigned to this proxy.
     *
     * Determines which proxy integration behavior the CLI infrastructure
     * should apply.
     *
     * Exposed through the public {@link type} getter.
     *
     * @type {CLIProxyType}
     */
    readonly #_type: CLIProxyType;

    /**
     * Creates a proxy for an existing CLI application.
     *
     * This constructor initializes the proxy's application reference and
     * integration type.
     *
     * Consumers should use the public {@link cli.createProxy} factory
     * instead of invoking this constructor directly:
     *
     * ```ts
     * const proxy = cli.createProxy(app, 'delegator');
     * ```
     *
     * The application is retained by reference. It is not cloned or
     * independently registered by the proxy.
     *
     * @param {ZexiApp} app
     * The application to associate with this proxy.
     *
     * Must be an instance of {@link ZexiApp}.
     *
     * @param {CLIProxyType} [type='delegator']
     * The integration type to assign to the proxy.
     *
     * Must be one of the values defined in {@link CLI_PROXY_TYPES}.
     *
     * @throws {TypeError}
     * If `app` is not an instance of {@link ZexiApp}.
     *
     * @throws {TypeError}
     * If `type` is not a string.
     *
     * @throws {TypeError}
     * If `type` is not included in {@link CLI_PROXY_TYPES}.
     *
     * @internal
     * @since 1.0.0
     */
    constructor(app: ZexiApp, type: CLIProxyType = 'delegator') {
        if (!(app instanceof ZexiApp)) {
            throw new TypeError('The "app" argument must be an instance of ZexiApp');
        }

        if (typeof type !== 'string') {
            throw new TypeError('The "type" argument must be a string');
        }

        if (!CLI_PROXY_TYPES.includes(type)) {
            throw new TypeError(`The "type" argument must be one of ${CLI_PROXY_TYPES.join(', ')}`);
        }

        this.#_app = app;
        this.#_type = type;
    }

    /**
     * Gets the proxied application.
     *
     * Returns the exact {@link ZexiApp} instance supplied when the proxy
     * was created.
     *
     * The application is returned by reference, not as a clone or separate
     * representation.
     *
     * @returns {ZexiApp}
     * The application associated with this proxy.
     *
     * @since 1.0.0
     */
    get app(): ZexiApp {
        return this.#_app;
    }

    /**
     * Gets the proxy integration type.
     *
     * Returns the integration type selected when the proxy was created.
     *
     * The CLI infrastructure uses this value to determine how the proxied
     * application is incorporated into the receiving command structure.
     *
     * @returns {CLIProxyType}
     * The proxy integration type (`'delegator'` or `'dispatcher'`).
     *
     * @since 1.0.0
     */
    get type(): CLIProxyType {
        return this.#_type;
    }
}

export default ZexiCLIProxy;