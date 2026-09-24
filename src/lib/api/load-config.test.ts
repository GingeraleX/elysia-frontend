/**
 * load-config.test.ts — the load call has to carry the caller's token.
 *
 * The load route is tenant-scoped: the backend resolves the tenant from the
 * verified bearer token, never from the `:user_id` in the path. A call without
 * the token is answered in the guest scope, so a signed-in tenant loading its
 * own config was refused by a route that had become tenant-scoped — the
 * settings screen read "not allowed" for a config the tenant owned.
 *
 * The client is faked the way the other API tests fake it: the one path this
 * test cares about is answered from here, and the headers it was given are
 * recorded so the test can see what the browser would have sent.
 *
 * The browser globals are stubbed and removed again. `authHeaders` asks
 * `typeof window` first and then reads the bare `localStorage`, so both have
 * to exist for the token to be found — and a `window` that outlives the file
 * makes React's server renderer pick its browser build.
 */
import { afterAll, beforeEach, describe, expect, it, mock } from "bun:test";
import { at } from "@/lib/narrow";

/** One call the client made, with the headers it was given. */
interface LoadCall {
  userId: string;
  configId: string;
  headers: Record<string, string> | undefined;
}

const calls: LoadCall[] = [];
let reply: { data: unknown; error: unknown } = { data: null, error: null };

void mock.module("@/lib/eden", () => ({
  api: {
    user: {
      config: (user: { user_id: string }) => (config: { config_id: string }) => ({
        load: {
          get: async (options?: { headers?: Record<string, string> }) => {
            calls.push({
              userId: user.user_id,
              configId: config.config_id,
              headers: options?.headers,
            });
            return reply;
          },
        },
      }),
    },
  },
}));

const { loadConfig } = await import("@/lib/api/load-config");

/**
 * The browser globals the token is read from.
 *
 * `authHeaders` asks `typeof window` first and then reads the bare
 * `localStorage`, so both have to exist for the token to be found.
 */
function signIn(token: string | null): void {
  const store = {
    getItem: (key: string) => (key === "auth_token" ? token : null),
  };
  Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
  Object.defineProperty(globalThis, "window", {
    value: { localStorage: store },
    configurable: true,
  });
}

/** Put the globals back the way the runtime had them. */
function signOut(): void {
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "localStorage");
}

beforeEach(() => {
  calls.length = 0;
  reply = {
    data: {
      config: { name: "Mine", settings: { BASE_MODEL: "a-model" } },
      frontend_config: { tree_timeout: 30_000 },
      local_endpoint: { base: "http://local/v1", url: "http://local/v1/chat/completions" },
      warnings: [],
    },
    error: null,
  };
  signIn(null);
});

afterAll(() => {
  signOut();
});

describe("loadConfig", () => {
  it("carries the signed-in caller's bearer token", async () => {
    signIn("token-123");

    await loadConfig("user-a", "config-a");

    expect(at(calls, 0, "load call").headers?.Authorization).toBe("Bearer token-123");
  });

  it("sends no token when there is none, so the call stays in the guest scope", async () => {
    await loadConfig("user-a", "config-a");

    expect(at(calls, 0, "load call").headers?.Authorization).toBeUndefined();
  });

  it("asks for the config it was given", async () => {
    await loadConfig("user-a", "config-a");

    expect(calls).toHaveLength(1);
    expect(at(calls, 0, "load call").userId).toBe("user-a");
    expect(at(calls, 0, "load call").configId).toBe("config-a");
  });

  it("maps the body the backend answered with", async () => {
    signIn("token-123");

    const payload = await loadConfig("user-a", "config-a");

    expect(payload.config?.name).toBe("Mine");
    expect(payload.config?.settings.BASE_MODEL).toBe("a-model");
    expect(payload.frontend_config?.tree_timeout).toBe(30_000);
    expect(payload.warnings).toEqual([]);
    expect(payload.error).toBeUndefined();
  });

  it("surfaces the backend's refusal instead of a config", async () => {
    reply = { data: null, error: { status: 403, value: { error: "tenant_mismatch" } } };

    const payload = await loadConfig("user-a", "config-a");

    expect(payload.config).toBeNull();
    expect(payload.error).toBe("tenant_mismatch");
  });

  it("does not call the API without an id", async () => {
    await loadConfig(null, "config-a");
    await loadConfig("user-a", null);

    expect(calls).toEqual([]);
  });
});
