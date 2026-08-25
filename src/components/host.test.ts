/**
 * host.test.ts — the one rule for a websocket URL.
 *
 * The chat socket and the import socket used to build their URLs from two
 * different bases: the chat from the browser's own location, the import from
 * the API host. In proxy mode the API host is empty, so the import socket was
 * opened with the relative URL "/ws/process_collection", which the browser
 * refuses — the data ingestion could not start at all.
 *
 * `websocketUrl` is now the only place a socket URL is built, and the base is
 * read when the rule is used rather than when the module is loaded, so every
 * deployment can be exercised here.
 */

import { afterEach, describe, expect, it } from "bun:test";
import { websocketUrl } from "./host";
import { API_BASE_GLOBAL } from "@/lib/api-base";

type RuntimeGlobals = typeof globalThis & { __ENVIRIA_API_BASE__?: string };

const originalEnv = process.env.API_BASE_URL;

/** The window bun does not have: the browser's own address. */
const originalWindow = Reflect.get(globalThis, "window");

const stubWindow = (protocol: string, host: string): void => {
  Object.defineProperty(globalThis, "window", {
    value: { location: { protocol, host } },
    configurable: true,
    writable: true,
  });
};

/** The deployment: a backend the server named, or none. */
const setDeployment = (base?: string): void => {
  Reflect.deleteProperty(globalThis as RuntimeGlobals, API_BASE_GLOBAL);
  if (base === undefined) delete process.env.API_BASE_URL;
  else process.env.API_BASE_URL = base;
};

afterEach(() => {
  Reflect.deleteProperty(globalThis as RuntimeGlobals, API_BASE_GLOBAL);
  if (originalEnv === undefined) delete process.env.API_BASE_URL;
  else process.env.API_BASE_URL = originalEnv;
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
  it("builds the socket URL from the backend the deployment names", () => {
    setDeployment("http://localhost:3000");
    expect(websocketUrl("query")).toBe("ws://localhost:3000/ws/query");
  });

  it("keeps the backend's path out of the socket URL", () => {
    setDeployment("http://backend.internal:8080/api");
    expect(websocketUrl("process_collection")).toBe(
      "ws://backend.internal:8080/ws/process_collection",
    );
  });

  it("follows the browser's own origin when the deployment names no backend", () => {
    setDeployment();
    stubWindow("https:", "app.example.com");
    expect(websocketUrl("query")).toBe("wss://app.example.com/ws/query");
  });

  it("follows the base the server published to the browser", () => {
    setDeployment();
    (globalThis as RuntimeGlobals).__ENVIRIA_API_BASE__ = "https://api.example.com";
    expect(websocketUrl("process_collection")).toBe("wss://api.example.com/ws/process_collection");
  });

  it("has no origin to name when there is no browser to ask and no backend", () => {
    // The server renders the page before there is a window, and no socket is
    // opened from there.
    setDeployment();
    expect(websocketUrl("query")).toBe("/ws/query");
  });
});
