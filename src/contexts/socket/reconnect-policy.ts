/**
 * When a socket counts as dead, and when a close is one we caused.
 *
 * Both rules used to live as conditions inside the socket effect, where the
 * browser found them first:
 *
 *   - the watchdog treated "not online yet" as "dead", and a socket that is
 *     still CONNECTING is not online yet — so it could abort a healthy
 *     connection mid-handshake. The browser then reported the close as
 *     "WebSocket is closed before the connection is established", and the
 *     error handler (which had no teardown guard, unlike the close handler)
 *     read it as a dead backend: the offline banner, every conversation
 *     marked failed, an error toast.
 *
 *   - a socket the app replaced on purpose is not a disconnection at all.
 *
 * The rules are pure functions here so they can be read — and tested —
 * without a browser and without a socket.
 */

/**
 * The `readyState` values, spelled out.
 *
 * They are the WebSocket constants in every browser, but the policy must be
 * readable — and testable — without a DOM, so the numbers live here.
 */
export const SOCKET_CONNECTING = 0;
export const SOCKET_OPEN = 1;
export const SOCKET_CLOSING = 2;
export const SOCKET_CLOSED = 3;

/**
 * Whether a socket in this state can no longer carry a message.
 *
 * A socket that is still CONNECTING is not dead: the handshake has not
 * finished, and closing it is what produced the browser's "closed before the
 * connection was established" error. Only a socket that is closing or closed
 * is beyond saving.
 */
export function isSocketDead(readyState: number): boolean {
  return readyState === SOCKET_CLOSING || readyState === SOCKET_CLOSED;
}

/**
 * Whether this socket was closed on purpose.
 *
 * A socket the app replaced is not a disconnection: reporting it as one put
 * the workspace into its offline state — the "not connected to the backend"
 * banner, every conversation marked failed — for a teardown the app caused.
 */
export function isDeliberateTeardown(disposed: boolean): boolean {
  return disposed;
}
