/**
 * host.test.ts — the one rule for a websocket URL.
 *
 * The chat socket and the import socket used to build their URLs from two
 * different bases: the chat from the browser's own location, the import from
 * the API host. In proxy mode the API host is empty, so the import socket was
 * opened with the relative URL "/ws/process_collection", which the browser
 * refuses — the data ingestion could not start at all.
 *
 * `websocketUrl` is now the only place a socket URL is built, and the modes are
 * read when the rule is used rather than when the module is loaded, so every
 * deployment can be exercised here.
 */

import { afterEach, describe, expect, it } from "bun:test";
import { websocketUrl } from "./host";

const ENV_KEYS = [
  "NEXT_PUBLIC_PROXY_MODE",
  "NEXT_PUBLIC_IS_STATIC",
  "NEXT_PUBLIC_BACKEND_URL",
] as const;

type EnvKey = (typeof ENV_KEYS)[number];

const originalEnv = new Map<EnvKey, string | undefined>(
  ENV_KEYS.map((key) => [key, process.env[key]]),
);

/** The window bun does not have: the browser's own address, for the modes that follow it. */
const originalWindow = Reflect.get(globalThis, "window");

/**
 * Set the deployment, and clear the modes it does not name.
 *
 * Every case states the whole deployment, so a case cannot pass because of an
 * environment variable that happened to be set.
 */
const setEnv = (values: Partial<Record<EnvKey, string>>): void => {
  for (const key of ENV_KEYS) {
    const value = values[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
};

const stubWindow = (protocol: string, host: string): void => {
  Object.defineProperty(globalThis, "window", {
    value: { location: { protocol, host } },
    configurable: true,
    writable: true,
  });
};

afterEach(() => {
  for (const [key, value] of originalEnv) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  if (originalWindow === undefined) {
    Reflect.deleteProperty(globalThis, "window");
  } else {
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
  }
});

describe("websocketUrl", () => {
  it("builds the socket URL from the configured backend in direct mode", () => {
    setEnv({ NEXT_PUBLIC_BACKEND_URL: "http://localhost:3000" });
    expect(websocketUrl("query")).toBe("ws://localhost:3000/ws/query");
  });

  it("keeps the backend's path out of the socket URL", () => {
    setEnv({ NEXT_PUBLIC_BACKEND_URL: "http://backend.internal:8080/api" });
    expect(websocketUrl("process_collection")).toBe(
      "ws://backend.internal:8080/ws/process_collection",
    );
  });

  it("follows the browser's own origin in proxy mode", () => {
    setEnv({ NEXT_PUBLIC_PROXY_MODE: "true", NEXT_PUBLIC_BACKEND_URL: "http://localhost:3000" });
    stubWindow("https:", "app.example.com");
    expect(websocketUrl("query")).toBe("wss://app.example.com/ws/query");
  });

  it("follows the browser's own origin in static mode", () => {
    setEnv({ NEXT_PUBLIC_IS_STATIC: "true" });
    stubWindow("http:", "static.example.com");
    expect(websocketUrl("process_collection")).toBe(
      "ws://static.example.com/ws/process_collection",
    );
  });

  it("falls back to the configured backend when there is no browser to ask", () => {
    // The server renders the page before there is a window. The rule must still
    // produce an absolute URL rather than a relative one the browser refuses.
    setEnv({ NEXT_PUBLIC_PROXY_MODE: "true", NEXT_PUBLIC_BACKEND_URL: "http://localhost:3000" });
    expect(websocketUrl("query")).toBe("ws://localhost:3000/ws/query");
  });
});
