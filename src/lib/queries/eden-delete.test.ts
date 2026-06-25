/**
 * eden-delete.test.ts — where a DELETE keeps the caller's credentials.
 *
 * Eden reads a DELETE's headers from its SECOND argument. The first is the
 * body, so `.delete({ headers })` sends `{ headers: { Authorization: … } }` as
 * JSON and sends no Authorization at all: the backend resolves the caller as a
 * guest, refuses the write, and the delete button appears to do nothing. Three
 * more deletes passed no arguments whatsoever and were refused the same way.
 *
 * Two guards, because the two failures need different eyes. The call itself is
 * faked and its arguments recorded, which is the only way to see which position
 * the headers landed in. The sources are then scanned, because a helper nobody
 * uses prevents nothing — the next delete written would repeat the mistake.
 *
 * The browser globals are stubbed and removed again: `authHeaders` asks
 * `typeof window` first and then reads the bare `localStorage`, and a `window`
 * that outlives the file makes React's server renderer pick its browser build.
 */

import { afterAll, describe, expect, it } from "bun:test";
import {
  applicationSourceFiles,
  readSource,
  withoutComments,
} from "../../../tests/support/source-scan";
import { edenDelete } from "./eden";

/** What the route was actually handed, position by position. */
interface Recorded {
  body: unknown;
  options: { headers?: Record<string, string>; query?: Record<string, string> } | undefined;
}

const recorded: Recorded[] = [];

/** A DELETE route that answers and remembers. */
const route = {
  delete: async (body: unknown, options?: Recorded["options"]) => {
    recorded.push({ body, options });
    return { data: null, error: null };
  },
};

function signIn(token: string | null): void {
  const store = { getItem: (key: string) => (key === "auth_token" ? token : null) };
  Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
  Object.defineProperty(globalThis, "window", {
    value: { localStorage: store },
    configurable: true,
  });
}

afterAll(() => {
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "localStorage");
});

describe("a DELETE through the shared call", () => {
  it("carries the bearer token in the argument Eden reads it from", async () => {
    signIn("token-123");
    recorded.length = 0;

    await edenDelete(route);

    const call = recorded[0];
    expect(call?.options?.headers?.Authorization).toBe("Bearer token-123");
    expect(call?.body).toBeUndefined();
  });

  it("sends no token when there is none, so the call stays in the guest scope", async () => {
    signIn(null);
    recorded.length = 0;

    await edenDelete(route);

    expect(recorded[0]?.options?.headers?.Authorization).toBeUndefined();
  });

  it("keeps the query the caller asked for", async () => {
    signIn("token-123");
    recorded.length = 0;

    await edenDelete(route, { query: { collection_name: "Invoices" } });

    expect(recorded[0]?.options?.query).toEqual({ collection_name: "Invoices" });
    expect(recorded[0]?.options?.headers?.Authorization).toBe("Bearer token-123");
  });

  it("keeps a header the caller added of its own", async () => {
    signIn("token-123");
    recorded.length = 0;

    await edenDelete(route, { headers: { "Accept-Language": "it" } });

    expect(recorded[0]?.options?.headers).toMatchObject({
      "Accept-Language": "it",
      Authorization: "Bearer token-123",
    });
  });
});

describe("the DELETE calls in the application", () => {
  /** Every source, with comments gone and the chains written on one line. */
  const sources = applicationSourceFiles().map((file) => ({
    file,
    code: withoutComments(readSource(file)).replace(/\s+/g, " "),
  }));

  it("never puts the headers where the body goes", () => {
    // `.delete({ headers })` is the whole defect: a JSON body shaped like a
    // headers object, and a request with no credentials on it.
    const offenders = sources
      .filter(({ code }) => /\.delete\(\s*\{[^}]*\bheaders\b/.test(code))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  it("never calls a DELETE with no arguments at all", () => {
    // A Set or a Map is always asked to delete a key, so empty parentheses can
    // only be an HTTP DELETE — one that carries neither token nor query.
    const offenders = sources
      .filter(({ code }) => /\.delete\(\s*\)/.test(code))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });
});
