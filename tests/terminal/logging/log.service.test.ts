import TerminalLogService from "@/core/terminal/logging/log.service";
import ZexiTerminalControllerInstance from "@/core/terminal/controller/controller";

import type { ZexiTerminalConfigs, ZexiLogLevel } from "@/core/terminal/types";
import type { TerminalLogEvent } from "@/core/terminal/events/types";

const ct = ZexiTerminalControllerInstance;

const LOG_METHODS: [ZexiLogLevel, ZexiLogLevel][] = [
    ["fatal", "fatal"],
    ["error", "error"],
    ["warn", "warn"],
    ["info", "info"],
    ["debug", "debug"]
];

const createConfigs = (
    overrides: Partial<ZexiTerminalConfigs> = {}
): ZexiTerminalConfigs => ({
    logLevel: "debug",
    includeMetadata: false,
    ...overrides
});

const flushEvents = () => new Promise<void>(resolve => setImmediate(resolve));
const createTaskCreateSpy = () => spyOn(ct.queue, "addTask").mockImplementation(() => ct.queue);

describe("TerminalLogService", () => {
    let service: TerminalLogService;
    let ensureScreenInitialized: ReturnType<typeof mock>;

    beforeEach(() => {
        ct.events.dispose();

        ensureScreenInitialized = mock();

        service = new TerminalLogService(
            createConfigs(),
            ensureScreenInitialized
        );
    });

    afterEach(() => {
        mock.restore();
        ct.events.dispose();
    });

    // ---------------------------------------------------------------------
    // 🔷 CONSTRUCTION
    // ---------------------------------------------------------------------

    describe("constructor", () => {
        it("should create a log service instance", () => {
            expect(service).toBeInstanceOf(TerminalLogService);
        });

        it("should retain the supplied screen initialization callback", () => {
            const callback = mock();

            const instance = new TerminalLogService(
                createConfigs(),
                callback
            );

            instance.info("Hello");

            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    // ---------------------------------------------------------------------
    // 🔷 LOGGING METHODS
    // ---------------------------------------------------------------------

    describe("logging methods", () => {
        it.each(LOG_METHODS)(
            "%s should emit the corresponding level-specific event",
            async (method, level) => {
                const listener = mock();

                ct.events.on(`log.${level}`, listener);

                service[method]("Hello", { print: false });

                await flushEvents();

                expect(listener).toHaveBeenCalledTimes(1);

                const event = listener.mock.calls[0][0] as TerminalLogEvent;

                expect(event.name).toBe(`log.${level}`);
                expect(event.level).toBe(level);
            }
        );

        it.each(LOG_METHODS)(
            "%s should emit the general log event",
            async (method, level) => {
                const listener = mock();

                ct.events.on("log", listener);

                service[method]("Hello", { print: false });

                await flushEvents();

                expect(listener).toHaveBeenCalledTimes(1);

                const event = listener.mock.calls[0][0] as TerminalLogEvent;

                expect(event.name).toBe(`log.${level}`);
                expect(event.level).toBe(level);
            }
        );

        it("should emit the level-specific event before the general event", async () => {
            const events: string[] = [];

            ct.events.on("log.info", () => events.push("specific"));
            ct.events.on("log", () => events.push("general"));

            service.info("Hello", { print: false });

            await flushEvents();

            expect(events).toEqual(["specific", "general"]);
        });

        it("should emit the same event object through both events", async () => {
            const levelListener = mock();
            const generalListener = mock();

            ct.events.on("log.info", levelListener);
            ct.events.on("log", generalListener);

            service.info("Hello", { print: false });

            await flushEvents();

            expect(levelListener).toHaveBeenCalledTimes(1);
            expect(generalListener).toHaveBeenCalledTimes(1);

            expect(levelListener.mock.calls[0][0])
                .toBe(generalListener.mock.calls[0][0]);
        });

        it("should emit deeply frozen events", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info({
                user: {
                    name: "Zexi"
                }
            }, { print: false });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(Object.isFrozen(event)).toBe(true);
            expect(Object.isFrozen(event.value)).toBe(true);
            expect(Object.isFrozen(event.value.original)).toBe(true);
            expect(Object.isFrozen(
                (event.value.original as { user: object }).user
            )).toBe(true);
        });

        it("should create an event with a unique identifier", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info("First", { print: false });
            service.info("Second", { print: false });

            await flushEvents();

            const first = listener.mock.calls[0][0] as TerminalLogEvent;
            const second = listener.mock.calls[1][0] as TerminalLogEvent;

            expect(first.id).toBeString();
            expect(second.id).toBeString();
            expect(first.id).not.toBe(second.id);
        });

        it("should include a valid timestamp", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info("Hello", { print: false });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.time).toBeString();
            expect(new Date(event.time).toISOString()).toBe(event.time);
        });

        it("should clone the supplied value before creating the event", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            const value = {
                user: {
                    name: "Zexi"
                }
            };

            service.info(value, { print: false });

            value.user.name = "Modified";

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.value.original).toEqual({
                user: {
                    name: "Zexi"
                }
            });
        });

        it("should provide the serialized and printable representations", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info({
                status: "ready"
            }, { print: false });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.value.serialized).toBeString();
            expect(event.value.printable).toBeString();

            expect(event.value.serialized).toContain('"status":"ready"');
        });

        it("preserves array slots in serialized and printable log values", async () => {
            const listener = mock();
            ct.events.on("log.info", listener);
            service.info({ values: [1, , undefined, 3], omitted: undefined, zero: -0 }, { print: false, ansi: false });
            await flushEvents();
            const event = listener.mock.calls[0][0] as TerminalLogEvent;
            const serialized = JSON.parse(event.value.serialized);
            expect(serialized.values[1].$kind).toBe("hole");
            expect(serialized.values[2].$kind).toBe("undefined");
            expect(serialized).not.toHaveProperty("omitted");
            expect(serialized.zero).toBe(0);
            expect(JSON.parse(event.value.printable)).toEqual(serialized);
            const original = event.value.original as { values: unknown[] };
            expect(1 in original.values).toBe(false);
            expect(2 in original.values).toBe(true);
        });

        it("preserves bigint precision and type in serialized and printable values", async () => {
            const listener = mock();
            ct.events.on("log.info", listener);
            service.info({ amount: 9007199254740993n, label: "two words" }, { print: false, ansi: false });
            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;
            const serialized = JSON.parse(event.value.serialized);
            const printable = JSON.parse(event.value.printable);
            expect(serialized.amount).toMatchObject({ $kind: "bigint", $payload: { value: "9007199254740993" } });
            expect(printable).toEqual(serialized);
            expect(serialized.label).toBe("two words");
        });

        it("keeps a root bigint distinct in debug output and serialized JSON", async () => {
            const listener = mock();
            ct.events.on("log.debug", listener);
            service.debug(9007199254740993n, { print: false, ansi: false });
            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;
            expect(event.value.original).toBe(9007199254740993n);
            expect(JSON.parse(event.value.serialized)).toMatchObject({
                $kind: "bigint", $payload: { value: "9007199254740993" }
            });
            expect(event.value.printable).toBe("9007199254740993n");
        });

        it("preserves typed arrays in serialized and printable values", async () => {
            const listener = mock();
            ct.events.on("log.info", listener);
            service.info(new Uint8Array([72, 101, 108, 108, 111]), { print: false, ansi: false });
            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;
            const serialized = JSON.parse(event.value.serialized);
            expect(serialized).toMatchObject({
                $kind: "typedarray",
                $payload: { type: "Uint8Array", encoding: "base64", data: "SGVsbG8=", length: 5 }
            });
            expect(JSON.parse(event.value.printable)).toEqual(serialized);
        });

        it("preserves symbol values in serialized and printable output", async () => {
            const listener = mock();
            ct.events.on("log.info", listener);
            service.info({ value: Symbol("secret") }, { print: false, ansi: false });
            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;
            const serialized = JSON.parse(event.value.serialized);
            expect(serialized.value).toMatchObject({
                $kind: "symbol", $payload: { description: "secret", globalKey: null, wellKnown: null }
            });
            expect(JSON.parse(event.value.printable)).toEqual(serialized);
        });

        it("should not capture a trace by default", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info("Hello", { print: false });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.trace).toBeUndefined();
        });

        it("should capture a trace when enabled", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info("Hello", {
                trace: true,
                print: false
            });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.trace).toBeDefined();
            expect(event.trace?.original).toBeArray();
            expect(event.trace?.original.length).toBeGreaterThan(0);
            expect(event.trace?.printable).toBeString();
        });

        it("should still emit events when printing is disabled", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info("Hello", { print: false });

            await flushEvents();

            expect(listener).toHaveBeenCalledTimes(1);
            expect(ensureScreenInitialized).not.toHaveBeenCalled();
        });
    });

    // ---------------------------------------------------------------------
    // 🔷 RENDERING OPTIONS
    // ---------------------------------------------------------------------

    describe("rendering options", () => {
        it("should use the debug renderer by default for debug messages", async () => {
            const listener = mock();

            ct.events.on("log.debug", listener);

            service.debug({
                status: "ready"
            }, { print: false });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.value.printable).toBeString();
            expect(event.value.printable.length).toBeGreaterThan(0);
        });

        it("should use the JSON renderer by default for non-debug messages", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info({
                status: "ready"
            }, { print: false });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.value.printable).toContain('"status"');
            expect(event.value.printable).toContain('"ready"');
        });

        it("should use the debug renderer when target is debug", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info({
                status: "ready"
            }, {
                target: "debug",
                print: false
            });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.value.printable).toBeString();
            expect(event.value.printable.length).toBeGreaterThan(0);
        });

        it("should use the JSON renderer when target is json", async () => {
            const listener = mock();

            ct.events.on("log.debug", listener);

            service.debug({
                status: "ready"
            }, {
                target: "json",
                print: false
            });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.value.printable).toContain('"status"');
            expect(event.value.printable).toContain('"ready"');
        });

        it("omits renderer styling when ansi is false", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.info({
                status: "ready"
            }, {
                ansi: false,
                print: false
            });

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.value.printable).not.toMatch(/\x1B\[[0-9;]*m/);
        });

        it.each(["json", "debug"] as const)(
            "preserves input ANSI sequences with the %s renderer when ansi is false",
            async target => {
                const listener = mock();
                ct.events.on("log.info", listener);

                const colored = "\x1b[31mready\x1b[0m";
                service.info(colored, { target, ansi: false, print: false });
                await flushEvents();

                const event = listener.mock.calls[0][0] as TerminalLogEvent;
                expect(event.value.printable).toContain(colored);
            }
        );
    });

    // ---------------------------------------------------------------------
    // 🔷 PRINTING
    // ---------------------------------------------------------------------

    describe("printing", () => {
        it("should ensure the screen is initialized before queuing output", () => {
            const addTask = createTaskCreateSpy();

            service.info("Hello");

            expect(ensureScreenInitialized).toHaveBeenCalledTimes(1);
            expect(addTask).toHaveBeenCalledTimes(1);
        });

        it("should queue a logging task with the expected priority", () => {
            const addTask = createTaskCreateSpy();

            service.info("Hello");

            expect(addTask).toHaveBeenCalledTimes(1);

            const task = addTask.mock.calls[0][0];

            expect(task.priority).toBe(1);
            expect(task.type).toBe("logging");
            expect(task.action).toBeFunction();
        });

        it("should mark error-level tasks as errors", () => {
            const addTask = createTaskCreateSpy();

            service.error("Something failed");

            const task = addTask.mock.calls[0][0];
            const create = spyOn(ct.screenEngine, "create")
                .mockReturnValue(undefined as never);

            task.action();

            expect(create).toHaveBeenCalledWith(
                expect.objectContaining({
                    isError: true,
                    final: true
                })
            );
        });

        it("should mark fatal-level tasks as errors", () => {
            const addTask = createTaskCreateSpy();

            service.fatal("Something failed");

            const task = addTask.mock.calls[0][0];
            const create = spyOn(ct.screenEngine, "create")
                .mockReturnValue(undefined as never);

            task.action();

            expect(create).toHaveBeenCalledWith(
                expect.objectContaining({
                    isError: true,
                    final: true
                })
            );
        });

        it("should not mark non-error tasks as errors", () => {
            const addTask = createTaskCreateSpy();

            service.info("Hello");

            const task = addTask.mock.calls[0][0];
            const create = spyOn(ct.screenEngine, "create")
                .mockReturnValue(undefined as never);

            task.action();

            expect(create).toHaveBeenCalledWith(
                expect.objectContaining({
                    isError: false,
                    final: true
                })
            );
        });

        it("should not queue output below the configured log level", () => {
            const addTask = createTaskCreateSpy();

            const instance = new TerminalLogService(
                createConfigs({ logLevel: "warn" }),
                ensureScreenInitialized
            );

            instance.info("Hello");

            expect(addTask).not.toHaveBeenCalled();
            expect(ensureScreenInitialized).not.toHaveBeenCalled();
        });

        it("should queue output at the configured log level", () => {
            const addTask = createTaskCreateSpy();

            const instance = new TerminalLogService(
                createConfigs({ logLevel: "warn" }),
                ensureScreenInitialized
            );

            instance.warn("Warning");

            expect(addTask).toHaveBeenCalledTimes(1);
        });

        it("should queue output above the configured log level", () => {
            const addTask = createTaskCreateSpy();

            const instance = new TerminalLogService(
                createConfigs({ logLevel: "warn" }),
                ensureScreenInitialized
            );

            instance.fatal("Fatal");

            expect(addTask).toHaveBeenCalledTimes(1);
        });

        it("should still emit events when the configured log level filters printing", async () => {
            const addTask = createTaskCreateSpy();

            const listener = mock();

            const instance = new TerminalLogService(
                createConfigs({ logLevel: "warn" }),
                ensureScreenInitialized
            );

            ct.events.on("log.info", listener);

            instance.info("Informational message");

            await flushEvents();

            expect(listener).toHaveBeenCalledTimes(1);
            expect(addTask).not.toHaveBeenCalled();
            expect(ensureScreenInitialized).not.toHaveBeenCalled();
        });

        it("should include metadata when configured", () => {
            const addTask = createTaskCreateSpy();

            const instance = new TerminalLogService(
                createConfigs({ includeMetadata: true }),
                ensureScreenInitialized
            );

            instance.info("Hello");

            const task = addTask.mock.calls[0][0];
            const create = spyOn(ct.screenEngine, "create")
                .mockReturnValue(undefined as never);

            task.action();

            const screenOptions = create.mock.calls[0][0] as { value: string };

            expect(screenOptions.value).toContain("[INFO]");
        });

        it("should append the trace to the queued output when enabled", () => {
            const addTask = createTaskCreateSpy();

            service.error("Something failed", { trace: true });

            const task = addTask.mock.calls[0][0];
            const create = spyOn(ct.screenEngine, "create")
                .mockReturnValue(undefined as never);

            task.action();

            const screenOptions = create.mock.calls[0][0] as { value: string };

            expect(screenOptions.value).toContain("\n");
        });
    });

    // ---------------------------------------------------------------------
    // 🔷 logEntry()
    // ---------------------------------------------------------------------

    describe("logEntry()", () => {
        it("should emit a log event for an already-rendered entry", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.logEntry("info", "Rendered entry");

            await flushEvents();

            expect(listener).toHaveBeenCalledTimes(1);

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.name).toBe("log.info");
            expect(event.level).toBe("info");
            expect(event.value.original).toBe("Rendered entry");
            expect(event.value.printable).toBe("Rendered entry");
            expect(event.value.serialized).toBe("Rendered entry");
        });

        it("should strip ANSI sequences from the serialized representation", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            const value = "\x1B[31mRendered entry\x1B[0m";

            service.logEntry("info", value);

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.value.original).toBe(value);
            expect(event.value.printable).toBe(value);
            expect(event.value.serialized).toBe("Rendered entry");
        });

        it("should emit the general log event", async () => {
            const listener = mock();

            ct.events.on("log", listener);

            service.logEntry("warn", "Rendered entry");

            await flushEvents();

            expect(listener).toHaveBeenCalledTimes(1);

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(event.level).toBe("warn");
        });

        it("should deeply freeze the emitted event", async () => {
            const listener = mock();

            ct.events.on("log.info", listener);

            service.logEntry("info", "Rendered entry");

            await flushEvents();

            const event = listener.mock.calls[0][0] as TerminalLogEvent;

            expect(Object.isFrozen(event)).toBe(true);
            expect(Object.isFrozen(event.value)).toBe(true);
        });

        it("should throw a TypeError when the value is not a string", () => {
            expect(() => {
                service.logEntry("info", 123 as never);
            }).toThrow(TypeError);

            expect(() => {
                service.logEntry("info", null as never);
            }).toThrow(
                "Expected `value` to be a string, received `object`"
            );
        });

        it("should not schedule terminal output", async () => {
            const addTask = createTaskCreateSpy();

            service.logEntry("info", "Rendered entry");

            await flushEvents();

            expect(addTask).not.toHaveBeenCalled();
            expect(ensureScreenInitialized).not.toHaveBeenCalled();
        });
    });
});
