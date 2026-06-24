/**
 * eden.test.ts — the deadline every Eden request runs under.
 *
 * Eden had no timeout at all, and it carries every tenant read: a backend that
 * accepted the connection and then said nothing left the panel spinning with no
 * answer and no error. The tenant's `client_timeout` now bounds each request.
 *
 * A deadline that fires is turned into the 504 the server never sent, so every
 * existing `{ data, error }` caller reports it through the path it already has.
 * Eden does not catch a rejected fetch — letting it throw would take down the
 * ~40 call sites that only branch on `error`.
 */
import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { TIMEOUT_BOUNDS } from "@enviria/contracts";
import { edenFetcher } from "./eden";
import { peekRequestDeadline, setRequestDeadline } from "./session/request-deadline";

const realFetch = globalThis.fetch;
let restore: (() => void) | undefined;

beforeEach(() => {
  setRequestDeadline(1_000);
});

afterEach(() => {
  restore?.();
  restore = undefined;
  globalThis.fetch = realFetch;
  setRequestDeadline(undefined);
});

/** A fetch that records the signal it was handed and answers immediately. */
function answeringFetch(status = 200) {
  const seen: (AbortSignal | undefined)[] = [];
  const stub = spyOn(globalThis, "fetch").mockImplementation(((_input, init) => {
    seen.push(init?.signal ?? undefined);
    return Promise.resolve(new Response("{}", { status }));
  }) as typeof fetch);
  restore = () => stub.mockRestore();
  return seen;
}

/** A fetch that never answers on its own — only the signal can end it. */
function hangingFetch() {
  const stub = spyOn(globalThis, "fetch").mockImplementation(((_input, init) => {
    const signal = init?.signal;
    if (signal?.aborted) return Promise.reject(signal.reason);
    return new Promise<Response>((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(signal.reason));
    });
  }) as typeof fetch);
  restore = () => stub.mockRestore();
}

describe("the Eden fetcher's deadline", () => {
  it("arms a signal on a request that carried none", async () => {
    const seen = answeringFetch();
    await edenFetcher("http://backend.test/api/thing");
    expect(seen[0]).toBeInstanceOf(AbortSignal);
    expect(seen[0]?.aborted).toBe(false);
  });

  it("answers a request that outruns the budget with a 504 and a reason", async () => {
    hangingFetch();
    const response = await edenFetcher("http://backend.test/api/thing");
    expect(response.status).toBe(504);
    const body = (await response.json()) as { error?: string };
    expect(typeof body.error).toBe("string");
    expect(body.error?.length).toBeGreaterThan(0);
  });

  it("reads the budget per request, not once at module load", async () => {
    hangingFetch();
    setRequestDeadline(60_000);
    const first = await Promise.race([
      edenFetcher("http://backend.test/api/thing"),
      new Promise<"still waiting">((r) => setTimeout(() => r("still waiting"), 120)),
    ]);
    // The generous budget is still running well past the moment the tight one
    // below has already given up — so the number is read each time, not captured.
    expect(first).toBe("still waiting");

    setRequestDeadline(TIMEOUT_BOUNDS.client_timeout.minimum);
    const second = await edenFetcher("http://backend.test/api/thing");
    expect(second.status).toBe(504);
  });

  it("keeps a caller's own cancellation working alongside the deadline", async () => {
    hangingFetch();
    const controller = new AbortController();
    const pending = edenFetcher("http://backend.test/api/thing", {
      signal: controller.signal,
    }).catch((err: unknown) => err);
    controller.abort(new Error("the caller changed its mind"));
    const outcome = await pending;
    // A caller's abort is not a timeout: it must not be reported as one.
    expect(outcome).toBeInstanceOf(Error);
    expect((outcome as Error).message).toContain("changed its mind");
  });

  it("leaves a response that arrived in time untouched", async () => {
    answeringFetch(201);
    const response = await edenFetcher("http://backend.test/api/thing");
    expect(response.status).toBe(201);
  });

  it("passes a real transport failure through rather than calling it a timeout", async () => {
    const stub = spyOn(globalThis, "fetch").mockRejectedValue(new Error("connection refused"));
    restore = () => stub.mockRestore();
    await expect(edenFetcher("http://backend.test/api/thing")).rejects.toThrow(
      "connection refused",
    );
  });

  it("keeps the preconnect helper the runtime expects on the client", () => {
    expect(typeof edenFetcher.preconnect).toBe("function");
  });

  it("uses the published budget, which is the tenant's setting", () => {
    setRequestDeadline(45_000);
    expect(peekRequestDeadline()).toBe(45_000);
  });
});

/**
 * The credential.
 *
 * The backend derives tenancy from a verified bearer token, never from the
 * `:user_id` in a path. Attaching it was left to each call site, and 28 of them
 * never did — so a config save arrived as a guest naming a real account and was
 * refused with `tenant_mismatch`. The fetcher is the one boundary every Eden
 * call already passes, so the credential belongs here rather than in 28 places
 * that can each forget it again.
 */
describe("the credential every Eden request carries", () => {
  /** A fetch that records the headers it was handed. */
  function recordingFetch() {
    const seen: (Headers | undefined)[] = [];
    const stub = spyOn(globalThis, "fetch").mockImplementation(((_input, init) => {
      seen.push(init?.headers ? new Headers(init.headers) : undefined);
      return Promise.resolve(new Response("{}", { status: 200 }));
    }) as typeof fetch);
    restore = () => stub.mockRestore();
    return seen;
  }

  function stubStorage(seed: Record<string, string>): void {
    const entries = new Map(Object.entries(seed));
    const store = {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => void entries.set(key, value),
      removeItem: (key: string) => void entries.delete(key),
      clear: () => entries.clear(),
    };
    Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: store },
      configurable: true,
    });
  }

  afterEach(() => {
    Reflect.deleteProperty(globalThis, "localStorage");
    Reflect.deleteProperty(globalThis, "window");
  });

  it("attaches the stored token when the caller sent no credential", async () => {
    stubStorage({ auth_token: "token-123" });
    const seen = recordingFetch();
    await edenFetcher("http://backend.test/user/config/u/c");
    expect(seen[0]?.get("Authorization")).toBe("Bearer token-123");
  });

  it("leaves an explicit credential alone, so a caller can still act for another identity", async () => {
    stubStorage({ auth_token: "stored-token" });
    const seen = recordingFetch();
    await edenFetcher("http://backend.test/user/config/u/c", {
      headers: { Authorization: "Bearer explicit-token" },
    });
    expect(seen[0]?.get("Authorization")).toBe("Bearer explicit-token");
  });

  it("sends no credential when nothing is stored, which is the guest", async () => {
    stubStorage({});
    const seen = recordingFetch();
    await edenFetcher("http://backend.test/user/config/u/c");
    expect(seen[0]?.get("Authorization")).toBeNull();
  });

  it("reads the token per request, so signing in does not need a new client", async () => {
    stubStorage({});
    const seen = recordingFetch();
    await edenFetcher("http://backend.test/user/config/u/c");
    expect(seen[0]?.get("Authorization")).toBeNull();

    globalThis.localStorage.setItem("auth_token", "token-after-login");
    await edenFetcher("http://backend.test/user/config/u/c");
    expect(seen[1]?.get("Authorization")).toBe("Bearer token-after-login");
  });

  it("keeps the headers the caller sent alongside the credential", async () => {
    stubStorage({ auth_token: "token-123" });
    const seen = recordingFetch();
    await edenFetcher("http://backend.test/user/config/u/c", {
      headers: { "Content-Type": "application/json", "Accept-Language": "it" },
    });
    expect(seen[0]?.get("Content-Type")).toBe("application/json");
    expect(seen[0]?.get("Accept-Language")).toBe("it");
    expect(seen[0]?.get("Authorization")).toBe("Bearer token-123");
  });

  it("carries the credential on a request that also runs under the deadline", async () => {
    stubStorage({ auth_token: "token-123" });
    const seen = recordingFetch();
    await edenFetcher("http://backend.test/user/config/u/c");
    expect(seen[0]?.get("Authorization")).toBe("Bearer token-123");
    expect(peekRequestDeadline()).toBe(1_000);
  });
});
