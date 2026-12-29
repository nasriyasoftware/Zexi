import ZexiTerminalControllerInstance from "@/core/terminal/controller/controller";
import TerminalCell from "@/core/terminal/screen/tom/cells/terminal.cell";
import { ZexiTerminalInteractionsCore } from "@/core/terminal/interaction/core/interactions";
import type TerminalLogService from "@/core/terminal/logging/log.service";
import type { TerminalCellOptions, TerminalCellTask, TerminalCellUpdateLogger } from "@/core/terminal/screen/tom/types";
import type { Mock } from "bun:test";

const ct = ZexiTerminalControllerInstance;

describe('ZexiTerminalInteractionsCore', () => {
    const logEntry = mock();

    const logService = {
        logEntry
    } as unknown as TerminalLogService;

    let queuedTask: TerminalCellTask | undefined;
    let restorers: (() => void)[] = [];

    const track = <T extends { mockRestore(): void }>(spy: T): T => {
        restorers.push(() => spy.mockRestore());
        return spy;
    };

    const interceptQueue = () => {
        return track(
            spyOn(ct.queue, 'addTask').mockImplementation((task) => {
                queuedTask = task;
                return ct.queue;
            })
        );
    };

    const mockAttachLogger = () => {
        return track(
            spyOn(TerminalCell, 'attachLogger').mockImplementation(() => { })
        );
    };

    const getTask = (): TerminalCellTask => {
        if (!queuedTask) {
            throw new Error('Expected a terminal cell task to be queued.');
        }

        return queuedTask;
    };

    const createEntry = (value = 'Working...') => {
        return { value } as TerminalCell;
    };

    const createCore = (initialize = mock()) => ({
        core: new ZexiTerminalInteractionsCore(logService, initialize),
        initialize
    });

    const getAttachedLogger = (
        attachLoggerSpy: ReturnType<typeof spyOn>
    ): TerminalCellUpdateLogger => {
        const logger = attachLoggerSpy.mock.calls[0]?.[1];

        if (typeof logger !== 'function') {
            throw new Error('Expected an update logger to be attached.');
        }

        return logger as TerminalCellUpdateLogger;
    };

    afterEach(() => {
        for (const restore of restorers.reverse()) {
            restore();
        }

        restorers = [];
        queuedTask = undefined;
        logEntry.mockClear();
    });

    describe('createEntry', () => {
        it('should ensure screen initialization before scheduling entry creation', () => {
            const events: string[] = [];

            const initialize = mock(() => {
                events.push('initialize');
            });

            const addTaskSpy = track(
                spyOn(ct.queue, 'addTask').mockImplementation(() => {
                    events.push('schedule');
                    return ct.queue;
                })
            );

            const { core } = createCore(initialize);

            core.createEntry({ value: 'Working...' });

            expect(initialize).toHaveBeenCalledTimes(1);
            expect(addTaskSpy).toHaveBeenCalledTimes(1);
            expect(events).toEqual(['initialize', 'schedule']);
        });

        it('should schedule the entry creation task with the correct configuration', () => {
            interceptQueue();

            const { core } = createCore();

            core.createEntry({ value: 'Working...' });

            const task = getTask();

            expect(task).toMatchObject({
                priority: 1,
                type: 'logging'
            });

            expect(task.action).toBeFunction();
            expect(task.onResolve).toBeFunction();
            expect(task.onReject).toBeFunction();
        });

        it('should delegate entry creation to the screen engine', async () => {
            const options = {
                value: 'Working...'
            } as TerminalCellOptions;

            const entry = createEntry();

            const createSpy = track(
                (spyOn(ct.screenEngine, 'create') as Mock<(() => any)>)
                    .mockResolvedValue(entry)
            );

            interceptQueue();

            const { core } = createCore();

            core.createEntry(options);

            const result = await getTask().action();

            expect(createSpy).toHaveBeenCalledTimes(1);
            expect(createSpy).toHaveBeenCalledWith(options, 'external');
            expect(result).toBe(entry);
        });

        it('should resolve with the created entry', () => {
            const entry = createEntry();

            mockAttachLogger();
            interceptQueue();

            const { core } = createCore();

            const promise = core.createEntry({ value: 'Working...' });

            getTask().onResolve!(entry);

            expect(promise).resolves.toBe(entry);
        });

        it('should attach an update logger to the created entry', () => {
            const entry = createEntry();

            const attachLoggerSpy = mockAttachLogger();

            interceptQueue();

            const { core } = createCore();

            const promise = core.createEntry({ value: 'Working...' });

            getTask().onResolve!(entry);

            expect(promise).resolves.toBe(entry);
            expect(attachLoggerSpy).toHaveBeenCalledTimes(1);
            expect(attachLoggerSpy).toHaveBeenCalledWith(
                entry,
                expect.any(Function)
            );
        });

        it('should reject when entry creation fails', () => {
            interceptQueue();

            const { core } = createCore();

            const promise = core.createEntry({ value: 'Working...' });

            const error = new Error('Entry creation failed.');

            getTask().onReject!(error);

            expect(promise).rejects.toBe(error);
        });

        describe('initial logging', () => {
            it('should not log the initial value by default', () => {
                const entry = createEntry();

                mockAttachLogger();
                interceptQueue();

                const { core } = createCore();

                const promise = core.createEntry({ value: 'Working...' });

                getTask().onResolve!(entry);

                expect(promise).resolves.toBe(entry);
                expect(logEntry).not.toHaveBeenCalled();
            });

            it('should not log the initial value when logging is disabled', () => {
                const entry = createEntry();

                mockAttachLogger();
                interceptQueue();

                const { core } = createCore();

                const promise = core.createEntry(
                    { value: 'Working...' },
                    { log: false }
                );

                getTask().onResolve!(entry);

                expect(promise).resolves.toBe(entry);
                expect(logEntry).not.toHaveBeenCalled();
            });

            it('should log the initial value when logging is enabled', () => {
                const entry = createEntry('Server started.');

                mockAttachLogger();
                interceptQueue();

                const { core } = createCore();

                const promise = core.createEntry(
                    { value: 'Server started.' },
                    { log: true }
                );

                getTask().onResolve!(entry);

                expect(promise).resolves.toBe(entry);
                expect(logEntry).toHaveBeenCalledTimes(1);
                expect(logEntry).toHaveBeenCalledWith(
                    'info',
                    'Server started.'
                );
            });

            it('should use the explicitly supplied log level', () => {
                const entry = createEntry('Something went wrong.');

                mockAttachLogger();
                interceptQueue();

                const { core } = createCore();

                const promise = core.createEntry(
                    { value: 'Something went wrong.' },
                    { log: true, level: 'error' }
                );

                getTask().onResolve!(entry);

                expect(promise).resolves.toBe(entry);
                expect(logEntry).toHaveBeenCalledTimes(1);
                expect(logEntry).toHaveBeenCalledWith(
                    'error',
                    'Something went wrong.'
                );
            });
        });

        describe('update logging', () => {
            it('should log an update when logging is enabled', () => {
                const entry = createEntry();

                const attachLoggerSpy = mockAttachLogger();

                interceptQueue();

                const { core } = createCore();

                const promise = core.createEntry({ value: 'Working...' });

                getTask().onResolve!(entry);

                const logger = getAttachedLogger(attachLoggerSpy);

                logger('Download complete.', {
                    log: true,
                    level: 'info'
                });

                expect(promise).resolves.toBe(entry);
                expect(logEntry).toHaveBeenCalledTimes(1);
                expect(logEntry).toHaveBeenCalledWith(
                    'info',
                    'Download complete.'
                );
            });

            it('should not log an update when logging is disabled', () => {
                const entry = createEntry();

                const attachLoggerSpy = mockAttachLogger();

                interceptQueue();

                const { core } = createCore();

                const promise = core.createEntry({ value: 'Working...' });

                getTask().onResolve!(entry);

                const logger = getAttachedLogger(attachLoggerSpy);

                logger('Still working...', {
                    log: false,
                    level: 'info'
                });

                expect(promise).resolves.toBe(entry);
                expect(logEntry).not.toHaveBeenCalled();
            });

            it('should forward the rendered value without transforming it', () => {
                const entry = createEntry();

                const attachLoggerSpy = mockAttachLogger();

                interceptQueue();

                const { core } = createCore();

                const promise = core.createEntry({ value: 'Working...' });

                getTask().onResolve!(entry);

                const logger = getAttachedLogger(attachLoggerSpy);

                const renderedValue = '\x1b[32mComplete\x1b[0m';

                logger(renderedValue, {
                    log: true,
                    level: 'info'
                });

                expect(promise).resolves.toBe(entry);
                expect(logEntry).toHaveBeenCalledWith(
                    'info',
                    renderedValue
                );
            });
        });
    });
});