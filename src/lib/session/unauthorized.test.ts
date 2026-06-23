import { describe, expect, it } from "bun:test";
import {
  discardSessionAndGoToLogin,
  isAuthExemptPath,
  isInlineRefusalPath,
  requestPath,
  shouldDiscardSession,
} from "./unauthorized";

/**
 * Characterization for the one 401 policy.
 *
 * The policy used to live inside the raw `fetch` client and nowhere else, so
 * every Eden call — which is how the frontend reads tenant data — went
 * unanswered. The two cases below are the ones that must not drift: a tenant
 * read that comes back 401 has to end the session, and the routes that answer
 * "are these credentials good" must not be torn down under the form.
 */

describe("shouldDiscardSession", () => {
  it("discards the session on a 401 from a tenant-scoped route", () => {
    // The mid-session expiry: the token died while the workspace was open.
    expect(shouldDiscardSession("/api/collections/user-a", 401)).toBe(true);
  });

  it("does not discard the session on a login refusal", () => {
    // "Wrong password" is an answer to the form, not the end of a session.
    expect(shouldDiscardSession("/auth/login", 401)).toBe(false);
  });

  it("does not discard the session on a registration refusal", () => {
    expect(shouldDiscardSession("/auth/register", 401)).toBe(false);
  });

  it("does not discard the session on the startup probe's refusal", () => {
    // The probe's 401 is the answer to "is this a session?", and the
    // AuthContext acts on it. The interceptor must not answer it a second
    // time, or the document that is already showing the sign-in screen
    // navigates away from itself.
    expect(shouldDiscardSession("/auth/session", 401)).toBe(false);
  });

  it("does not discard the session on any other status", () => {
    // A 403 is a permission answer and a 500 is a server problem; neither
    // says the token is dead.
    expect(shouldDiscardSession("/api/collections/user-a", 403)).toBe(false);
    expect(shouldDiscardSession("/api/collections/user-a", 500)).toBe(false);
    expect(shouldDiscardSession("/api/collections/user-a", 200)).toBe(false);
  });

  it("exempts the auth routes and nothing else", () => {
    expect(isAuthExemptPath("/auth/login")).toBe(true);
    expect(isAuthExemptPath("/auth/register")).toBe(true);
    expect(isAuthExemptPath("/auth/session")).toBe(true);
    expect(isAuthExemptPath("/api/collections")).toBe(false);
    // A route that merely starts with the same letters is not exempt.
    expect(isAuthExemptPath("/authentication/status")).toBe(false);
  });
});

/**
 * A refusal the caller renders is not a dead session.
 *
 * `GET /audit/raw/:query_id` answers 401 to anyone who is not signed in and
 * approved, and that answer is the panel's content: `get-raw-audit` maps it to
 * `{ status: "unavailable", reason: "http_401" }` and the reasoning tab shows
 * the server's localized message. Under the blanket policy a guest pressing
 * "raw audit" was read as "this token is dead", which cleared the stored
 * session — guest mode included — and navigated to the sign-in screen before
 * the panel could render the refusal it was built to render.
 */
describe("inline refusals", () => {
  it("does not discard the session on a raw-audit 401", () => {
    expect(shouldDiscardSession("/audit/raw/8f2c1d34-6b1a-4e0f-9c2b-1a7d5e9f0c34", 401)).toBe(
      false,
    );
    expect(isInlineRefusalPath("/audit/raw")).toBe(true);
  });

  it("does not widen the exemption past the route that renders", () => {
    // Only the raw-audit read is a renderable refusal; every other 401 is
    // still the mid-session expiry it has always meant.
    expect(isInlineRefusalPath("/audit/rawx/1")).toBe(false);
    expect(isInlineRefusalPath("/audit")).toBe(false);
    expect(shouldDiscardSession("/db/user-a/saved_trees", 401)).toBe(true);
    expect(shouldDiscardSession("/collections/device-fp/list", 401)).toBe(true);
    expect(shouldDiscardSession("/presets", 401)).toBe(true);
  });

  it("leaves the other statuses alone", () => {
    // A 403 from the raw audit is a permission answer, and a 500 is a server
    // problem; neither of them is content the panel was built to show.
    expect(shouldDiscardSession("/audit/raw/8f2c1d34-6b1a-4e0f-9c2b-1a7d5e9f0c34", 403)).toBe(
      false,
    );
    expect(shouldDiscardSession("/audit/raw/8f2c1d34-6b1a-4e0f-9c2b-1a7d5e9f0c34", 500)).toBe(
      false,
    );
  });
});

describe("requestPath", () => {
  it("reads the path out of an absolute URL", () => {
    expect(requestPath("http://localhost:3000/auth/login")).toBe("/auth/login");
  });

  it("reads the path out of a relative URL", () => {
    // Proxy mode: the Eden client builds "/auth/login" with no origin.
    expect(requestPath("/auth/login")).toBe("/auth/login");
  });

  it("reads the path out of a URL object", () => {
    expect(requestPath(new URL("http://localhost:3000/api/collections"))).toBe("/api/collections");
  });
});

describe("discardSessionAndGoToLogin", () => {
  it("is inert outside a browser", () => {
    // The policy is also loaded by the server bundle and by the tests; it
    // must not assume a document exists.
    expect(() => discardSessionAndGoToLogin()).not.toThrow();
  });
});
