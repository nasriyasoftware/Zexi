import zexi from "@/zexi";
import { CLI_PROXY_TYPES, ZexiCLIProxy } from "@/core/cli/kernal/assets/commands";
import type { ZexiApp } from "@/core/cli/kernal/assets/app/app";

describe("ZexiCLIProxy", () => {
    const createApp = () => zexi.cli.createApp('test');

    describe("constructor", () => {
        it("creates a proxy with the delegator type by default", () => {
            const app = createApp();
            const proxy = new ZexiCLIProxy(app);

            expect(proxy.app).toBe(app);
            expect(proxy.type).toBe("delegator");
        });

        it("creates a proxy with the delegator type when explicitly provided", () => {
            const app = createApp();
            const proxy = new ZexiCLIProxy(app, "delegator");

            expect(proxy.app).toBe(app);
            expect(proxy.type).toBe("delegator");
        });

        it("creates a proxy with the dispatcher type", () => {
            const app = createApp();
            const proxy = new ZexiCLIProxy(app, "dispatcher");

            expect(proxy.app).toBe(app);
            expect(proxy.type).toBe("dispatcher");
        });

        it("rejects an application that is not a ZexiApp instance", () => {
            expect(
                () => new ZexiCLIProxy({} as ZexiApp)
            ).toThrow(
                new TypeError('The "app" argument must be an instance of ZexiApp')
            );
        });

        it("rejects null as the application", () => {
            expect(
                () => new ZexiCLIProxy(null as unknown as ZexiApp)
            ).toThrow(
                new TypeError('The "app" argument must be an instance of ZexiApp')
            );
        });

        it("rejects undefined as the application", () => {
            expect(
                () => new ZexiCLIProxy(undefined as unknown as ZexiApp)
            ).toThrow(
                new TypeError('The "app" argument must be an instance of ZexiApp')
            );
        });

        it("rejects a non-string proxy type", () => {
            const app = createApp();

            expect(
                () => new ZexiCLIProxy(app, 123 as any)
            ).toThrow(
                new TypeError('The "type" argument must be a string')
            );
        });

        it("rejects null as the proxy type", () => {
            const app = createApp();

            expect(
                () => new ZexiCLIProxy(app, null as any)
            ).toThrow(
                new TypeError('The "type" argument must be a string')
            );
        });

        it("rejects undefined when explicitly supplied as the proxy type only if validation rejects it", () => {
            const app = createApp();

            // An explicitly supplied undefined triggers the parameter default,
            // so the proxy uses the default delegator type.
            const proxy = new ZexiCLIProxy(app, undefined as any);

            expect(proxy.type).toBe("delegator");
        });

        it("rejects an unsupported string proxy type", () => {
            const app = createApp();

            expect(
                () => new ZexiCLIProxy(app, "unsupported" as any)
            ).toThrow(
                new TypeError(
                    `The "type" argument must be one of ${CLI_PROXY_TYPES.join(", ")}`
                )
            );
        });

        it("rejects an empty string proxy type", () => {
            const app = createApp();

            expect(
                () => new ZexiCLIProxy(app, "" as any)
            ).toThrow(
                new TypeError(
                    `The "type" argument must be one of ${CLI_PROXY_TYPES.join(", ")}`
                )
            );
        });
    });

    describe("app", () => {
        it("returns the exact application instance supplied to the constructor", () => {
            const app = createApp();
            const proxy = new ZexiCLIProxy(app);

            expect(proxy.app).toBe(app);
        });

        it("returns the same application reference on repeated access", () => {
            const app = createApp();
            const proxy = new ZexiCLIProxy(app);

            expect(proxy.app).toBe(proxy.app);
        });
    });

    describe("type", () => {
        it("returns the selected delegator type", () => {
            const proxy = new ZexiCLIProxy(createApp(), "delegator");

            expect(proxy.type).toBe("delegator");
        });

        it("returns the selected dispatcher type", () => {
            const proxy = new ZexiCLIProxy(createApp(), "dispatcher");

            expect(proxy.type).toBe("dispatcher");
        });

        it("returns the same type on repeated access", () => {
            const proxy = new ZexiCLIProxy(createApp(), "dispatcher");

            expect(proxy.type).toBe(proxy.type);
        });
    });

    describe("read-only properties", () => {
        it("does not expose an app setter", () => {
            const proxy = new ZexiCLIProxy(createApp());

            expect(
                Object.getOwnPropertyDescriptor(
                    Object.getPrototypeOf(proxy),
                    "app"
                )?.set
            ).toBeUndefined();
        });

        it("does not expose a type setter", () => {
            const proxy = new ZexiCLIProxy(createApp());

            expect(
                Object.getOwnPropertyDescriptor(
                    Object.getPrototypeOf(proxy),
                    "type"
                )?.set
            ).toBeUndefined();
        });

        it("does not expose the private application field", () => {
            const proxy = new ZexiCLIProxy(createApp());

            expect(Object.keys(proxy)).toEqual([]);
            expect(Object.getOwnPropertyNames(proxy)).toEqual([]);
        });

        it("does not expose the private type field", () => {
            const proxy = new ZexiCLIProxy(createApp(), "dispatcher");

            expect(Object.keys(proxy)).toEqual([]);
            expect(Object.getOwnPropertyNames(proxy)).toEqual([]);
        });
    });

    describe("instance isolation", () => {
        it("keeps different application references isolated", () => {
            const firstApp = createApp();
            const secondApp = createApp();

            const firstProxy = new ZexiCLIProxy(firstApp);
            const secondProxy = new ZexiCLIProxy(secondApp);

            expect(firstProxy.app).toBe(firstApp);
            expect(secondProxy.app).toBe(secondApp);
            expect(firstProxy.app).not.toBe(secondProxy.app);
        });

        it("keeps different proxy types isolated", () => {
            const app = createApp();

            const delegator = new ZexiCLIProxy(app, "delegator");
            const dispatcher = new ZexiCLIProxy(app, "dispatcher");

            expect(delegator.type).toBe("delegator");
            expect(dispatcher.type).toBe("dispatcher");
        });

        it("allows multiple proxies to reference the same application", () => {
            const app = createApp();

            const firstProxy = new ZexiCLIProxy(app, "delegator");
            const secondProxy = new ZexiCLIProxy(app, "dispatcher");

            expect(firstProxy.app).toBe(app);
            expect(secondProxy.app).toBe(app);
            expect(firstProxy.app).toBe(secondProxy.app);
        });
    });
});