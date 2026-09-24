/**
 * api-base.test.ts — where the backend is.
 *
 * The base is a fact of the deployment, so it is read when a request is made
 * and not when a module is loaded. These cases state the deployment (a base
 * or none) and then ask what a request would be sent to.
 */
import { afterEach, describe, expect, it } from "bun:test";
import { API_BASE_GLOBAL, apiBase, apiBaseScript, resolveApiUrl } from "./api-base";

type RuntimeGlobals = typeof globalThis & { __ENVIRIA_API_BASE__?: string };

const originalEnv = process.env.API_BASE_URL;

afterEach(() => {
  Reflect.deleteProperty(globalThis as RuntimeGlobals, API_BASE_GLOBAL);
  if (originalEnv === undefined) delete process.env.API_BASE_URL;
  else process.env.API_BASE_URL = originalEnv;
});

describe("the deployment's backend", () => {
  it("is the page's own origin when the deployment names none", () => {
    delete process.env.API_BASE_URL;
    expect(apiBase()).toBe("");
    expect(resolveApiUrl("/api/custom/mode-status")).toBe("/api/custom/mode-status");
  });

  it("is what the server published, when the browser has it", () => {
    (globalThis as RuntimeGlobals).__ENVIRIA_API_BASE__ = "http://backend.test";
    expect(apiBase()).toBe("http://backend.test");
    expect(resolveApiUrl("/api/custom/mode-status")).toBe(
      "http://backend.test/api/custom/mode-status",
    );
  });

  it("is what the server's environment says, when the browser has nothing", () => {
    process.env.API_BASE_URL = "http://backend.test:3000";
    expect(apiBase()).toBe("http://backend.test:3000");
    expect(resolveApiUrl("/auth/session")).toBe("http://backend.test:3000/auth/session");
  });

  it("is read per request, so a deployment can change without a new client", () => {
    delete process.env.API_BASE_URL;
    expect(resolveApiUrl("/auth/session")).toBe("/auth/session");
    process.env.API_BASE_URL = "http://backend.test";
    expect(resolveApiUrl("/auth/session")).toBe("http://backend.test/auth/session");
  });

  it("leaves an absolute path alone", () => {
    process.env.API_BASE_URL = "http://backend.test";
    expect(resolveApiUrl("http://elsewhere.test/thing")).toBe("http://elsewhere.test/thing");
  });

  it("does not double the slash between the base and the path", () => {
    process.env.API_BASE_URL = "http://backend.test/";
    expect(resolveApiUrl("/auth/session")).toBe("http://backend.test/auth/session");
  });

  it("publishes itself to the browser", () => {
    process.env.API_BASE_URL = "http://backend.test";
    expect(apiBaseScript()).toBe(`window.${API_BASE_GLOBAL}="http://backend.test"`);
  });

  it("publishes an empty base when the deployment names none", () => {
    delete process.env.API_BASE_URL;
    expect(apiBaseScript()).toBe(`window.${API_BASE_GLOBAL}=""`);
  });

  it("cannot be tricked into closing the script tag it is written into", () => {
    process.env.API_BASE_URL = "http://backend.test/</script><script>alert(1)</script>";
    expect(apiBaseScript()).not.toContain("</script>");
  });
});
