import { describe, expect, it } from "bun:test";
import {
  isDeliberateTeardown,
  isSocketDead,
  SOCKET_CLOSED,
  SOCKET_CLOSING,
  SOCKET_CONNECTING,
  SOCKET_OPEN,
} from "./reconnect-policy";

/**
 * Characterization for the socket lifecycle rules.
 *
 * The reported error was "WebSocket error: {}" at the socket's error
 * handler, followed by the workspace's own "connection to backend lost"
 * toast. Both came from the app closing a socket that was still connecting
 * and reading the browser's complaint as a dead backend. The two rules below
 * are what stops that: a connecting socket is not dead, and a socket we closed
 * on purpose is not a disconnection.
 */

describe("isSocketDead", () => {
  it("does not call a connecting socket dead", () => {
    // The regression: the watchdog used to treat "not online yet" as dead
    // and close a healthy socket mid-handshake, which is what the browser
    // reported as "closed before the connection was established".
    expect(isSocketDead(SOCKET_CONNECTING)).toBe(false);
  });

  it("does not call an open socket dead", () => {
    expect(isSocketDead(SOCKET_OPEN)).toBe(false);
  });

  it("calls a closing socket dead", () => {
    // A socket on its way out cannot carry a message, so the watchdog may
    // replace it.
    expect(isSocketDead(SOCKET_CLOSING)).toBe(true);
  });

  it("calls a closed socket dead", () => {
    expect(isSocketDead(SOCKET_CLOSED)).toBe(true);
  });

  it("matches the WebSocket constants it stands for", () => {
    // The policy spells the numbers out so it needs no DOM; they must stay
    // the browser's values.
    expect(SOCKET_CONNECTING).toBe(WebSocket.CONNECTING);
    expect(SOCKET_OPEN).toBe(WebSocket.OPEN);
    expect(SOCKET_CLOSING).toBe(WebSocket.CLOSING);
    expect(SOCKET_CLOSED).toBe(WebSocket.CLOSED);
  });
});

describe("isDeliberateTeardown", () => {
  it("recognises a socket the app closed on purpose", () => {
    expect(isDeliberateTeardown(true)).toBe(true);
  });

  it("does not mistake a real disconnection for a teardown", () => {
    // The other half: the guard must not swallow a genuine backend outage,
    // or the workspace would sit in its "connected" state with a dead socket.
    expect(isDeliberateTeardown(false)).toBe(false);
  });
});
