/**
 * auth-headers.test.ts — the language the API is asked to answer in.
 *
 * localeHeaders() used to read localStorage["language"], a key no code ever
 * wrote, so every decision call reached the backend without Accept-Language
 * and server-authored copy (the undo prefix) came back English in an Italian
 * session. The document's own <html lang> is the live source: the localization
 * provider keeps it in sync with the chosen language, and documentLocale()
 * already reads it for code outside React.
 */
import { afterEach, describe, expect, it } from "bun:test";
import { authHeaders, localeHeaders } from "./auth-headers";

const realWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const realDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
const realLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

function stub(name: string, value: unknown): void {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

function restore(name: string, descriptor: PropertyDescriptor | undefined): void {
  if (descriptor) Object.defineProperty(globalThis, name, descriptor);
  else Reflect.deleteProperty(globalThis, name);
}

afterEach(() => {
  restore("window", realWindow);
  restore("document", realDocument);
  restore("localStorage", realLocalStorage);
});

describe("localeHeaders", () => {
  it("says nothing on the server, where there is no reader's document", () => {
    expect(localeHeaders()).toEqual({});
  });

  it("asks for the language the document is actually rendered in", () => {
    stub("window", {});
    stub("document", { documentElement: { lang: "it" } });
    expect(localeHeaders()).toEqual({ "Accept-Language": "it" });
  });

  it("normalizes a regional tag to the locale the backend serves", () => {
    stub("window", {});
    stub("document", { documentElement: { lang: "pt-BR" } });
    expect(localeHeaders()).toEqual({ "Accept-Language": "pt" });
  });

  it("falls back to the default locale when the document declares none", () => {
    stub("window", {});
    stub("document", { documentElement: { lang: "" } });
    expect(localeHeaders()).toEqual({ "Accept-Language": "en" });
  });
});

describe("authHeaders", () => {
  it("carries only the content type for a guest with no token", () => {
    stub("window", {});
    stub("localStorage", { getItem: () => null });
    expect(authHeaders()).toEqual({ "Content-Type": "application/json" });
  });

  it("carries the stored bearer token and any extra headers", () => {
    stub("window", {});
    stub("localStorage", {
      getItem: (key: string) => (key === "auth_token" ? "test-session" : null),
    });
    expect(authHeaders({ "X-Trace": "t1" })).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer test-session",
      "X-Trace": "t1",
    });
  });
});
