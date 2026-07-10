/**
 * paths.test.ts — the URL helpers the invite flow depends on.
 *
 * The regression these pin: an invite link has to land the recipient on the
 * workspace sign-in view with its token still in the address. It used to point
 * at the landing page ("?invite=…"), and pressing sign-in there pushed a fresh
 * "/app?page=login" — dropping the query and silently founding a new tenant
 * instead of joining the inviter's. appUrl("…", "login", { invite }) is the fix;
 * it must keep the token in the query string on both locale shapes.
 */
import { describe, expect, it } from "bun:test";

import { appUrl, localePath } from "./paths";

describe("appUrl", () => {
  it("builds the workspace login view with the invite token in the query", () => {
    expect(appUrl("en", "login", { invite: "tok123" })).toBe("/app?page=login&invite=tok123");
  });

  it("locale-prefixes the same view for a non-default language", () => {
    expect(appUrl("it", "login", { invite: "tok123" })).toBe("/it/app?page=login&invite=tok123");
  });

  it("omits an undefined param rather than serialising it as a token", () => {
    expect(appUrl("en", "login", { invite: undefined })).toBe("/app?page=login");
  });

  it("collapses the default locale to the bare workspace path", () => {
    expect(localePath("en", "app")).toBe("/app");
    expect(localePath("it", "app")).toBe("/it/app");
  });
});
