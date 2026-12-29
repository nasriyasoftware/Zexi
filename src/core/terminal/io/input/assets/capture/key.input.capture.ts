import KeyInputSession from "../session/key.input.session";
import { EventEmitter } from "@nasriya/atomix/tools";
import type { StdinKeyInputCaptureEvent, StdinKeyInputCaptureEvents, StdinKeyInputConsumerHandler } from "../types";

/**
 * Provides an event-driven abstraction over a keyboard input session.
 *
 * `KeyInputCapture` connects a `KeyInputSession` to an event emitter, allowing
 * consumers to subscribe to parsed keyboard input without directly coupling
 * their input-processing logic to the session's internal input handling.
 *
 * The underlying session remains accessible through {@link session}, while
 * keyboard input is forwarded through the `input` event. This separation allows
 * consumers to manage the session lifecycle independently from the logic that
 * processes received input.
 *
 * The constructor optionally registers an initial input handler. Additional
 * handlers can be registered or removed through {@link on} and {@link off}.
 *
 * @example
 * ```ts
 * const capturer = new KeyInputCapture((key, release) => {
 *     console.log(key);
 * });
 *
 * capturer.on('input', (key, release) => {
 *     // Handle keyboard input.
 * });
 *
 * await capturer.session.acquire();
 * ```
 *
 * @since 1.0.4
 */
class KeyInputCapture {
    /**
     * Underlying keyboard input session.
     *
     * The session is responsible for acquiring and releasing STDIN input
     * ownership and forwarding parsed keyboard input to the capture's event
     * emitter.
     *
     * Session lifecycle operations intentionally remain exposed through this
     * property rather than being duplicated on `KeyInputCapture`, preserving
     * the distinction between input capture and session management.
     * 
     * @since 1.0.4
     */
    readonly #_session: KeyInputSession;

    /**
     * Event emitter used to distribute keyboard input notifications.
     *
     * All input received from the underlying session is forwarded through the
     * `input` event. The emitter also allows multiple consumers to observe the
     * same input stream independently.
     * 
     * @since 1.0.4
     */
    readonly #_events = new EventEmitter<StdinKeyInputCaptureEvents>();

    /**
     * Creates a keyboard input capturer.
     *
     * Initializes an underlying {@link KeyInputSession} and connects its input
     * callback to the capture's event emitter. If an initial input handler is
     * supplied, it is registered before the session is initialized so that it
     * can receive input as soon as the session becomes active.
     *
     * @param onInput - Optional initial handler invoked whenever keyboard input
     * is received. Additional handlers can be registered using {@link on}.
     *
     * @throws {TypeError} If `onInput` is provided but is not a function.
     *
     * @since 1.0.4
     */
    constructor(onInput?: StdinKeyInputConsumerHandler) {
        if (onInput !== undefined) {
            if (typeof onInput !== 'function') {
                throw new TypeError(`The "onInput" handler passed to the key input capturer is expected to be a function, but instead got ${typeof onInput}`);
            }

            this.#_events.on('input', onInput);
        }

        this.#_session = new KeyInputSession(async (key, release) => {
            await this.#_events.emit('input', key, release);
        });
    }

    /**
     * Gets the underlying keyboard input session.
     *
     * Provides access to the session's lifecycle operations, including
     * acquisition and release. Consumers should use this property when they
     * need to control the STDIN session rather than treating those operations
     * as responsibilities of the capture abstraction.
     *
     * @returns The underlying {@link KeyInputSession} instance.
     *
     * @since 1.0.4
     */
    get session() { return this.#_session }

    /**
     * Registers an event handler.
     *
     * Registered handlers are invoked whenever the corresponding event is
     * emitted. Multiple handlers may subscribe to the same event, allowing
     * independent consumers to process the captured input.
     *
     * @typeParam E - Event name being subscribed to.
     * @param event - Name of the event to subscribe to.
     * @param handler - Handler invoked when the event is emitted.
     *
     * @since 1.0.4
     */
    on<E extends StdinKeyInputCaptureEvent>(
        event: E,
        handler: StdinKeyInputCaptureEvents[E]
    ) {
        this.#_events.on<StdinKeyInputCaptureEvent>(event, handler)
    }

    /**
     * Removes a previously registered event handler.
     *
     * Removes the specified handler from the given event without affecting
     * other handlers registered for that event.
     *
     * @typeParam E - Event name from which the handler is removed.
     * @param event - Name of the event to unsubscribe from.
     * @param handler - Previously registered handler to remove.
     *
     * @since 1.0.4
     */
    off<E extends StdinKeyInputCaptureEvent>(
        event: E,
        handler: StdinKeyInputCaptureEvents[E]
    ) {
        this.#_events.remove.handler(event, handler);
    }
}

export default KeyInputCapture;