/**
 * eden-base.test.ts — the address every Eden request goes to.
 *
 * The client builds a relative path and the base of the deployment is added
 * when the request is made. Eden does not accept a relative base on its own:
 * given a base without a scheme it invents an origin for it, and an empty base
 * becomes `https://` — a URL with no host. Every path then resolves against it
 * as if its first segment were a host: `/auth/session` is fetched from
 * `https://auth/session`, which does not resolve, and the workspace cannot read
 * anything at all.
 */
import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { setRequestDeadline } from "./session/request-deadline";

const realFetch = globalThis.fetch;
const originalEnv = process.env.API_BASE_URL;
let restore: (() => void) | undefined;

beforeEach(() => {
  setRequestDeadline(1_000);
});

afterEach(() => {
  restore?.();
  restore = undefined;
  globalThis.fetch = realFetch;
  setRequestDeadline(undefined);
  if (originalEnv === undefined) delete process.env.API_BASE_URL;
  else process.env.API_BASE_URL = originalEnv;
});

/** A fetch that records the URLs it was handed. */
function recordingFetch(): string[] {
  const seen: string[] = [];
  const stub = spyOn(globalThis, "fetch").mockImplementation(((input: RequestInfo | URL) => {
    seen.push(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    return Promise.resolve(new Response("{}", { status: 200 }));
  }) as typeof fetch);
  restore = () => stub.mockRestore();
  return seen;
}

describe("the address every Eden request goes to", () => {
  it("is the page's own origin when the deployment names no backend", async () => {
    delete process.env.API_BASE_URL;
    const seen = recordingFetch();
    const { api } = await import("./eden");

    await api.api.custom["mode-status"].get();

    expect(seen[0]).toBe("/api/custom/mode-status");
  });

  it("is the deployment's backend when it names one", async () => {
    process.env.API_BASE_URL = "http://backend.test";
    const seen = recordingFetch();
    const { api } = await import("./eden");

    await api.api.custom["mode-status"].get();

    expect(seen[0]).toBe("http://backend.test/api/custom/mode-status");
  });

  it("keeps a path that carries no prefix relative too", async () => {
    delete process.env.API_BASE_URL;
    const seen = recordingFetch();
    const { api } = await import("./eden");

    await api.auth.session.get();

    expect(seen[0]).toBe("/auth/session");
  });
});
