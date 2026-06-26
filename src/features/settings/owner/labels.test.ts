/**
 * labels.test.ts — what a role, an approval state and a model kind are called.
 *
 * These read through the real English locale rather than a stub `t`, because
 * the failure worth catching is a key that does not exist: `t` returns the key
 * path itself in that case, so a label asserting "Approved" would assert
 * "settings.owner.users.statusApproved" and pass against a stub.
 */

import { describe, expect, it } from "bun:test";
import en from "@locales/en.json";
import type { AdminUser } from "@/lib/api/admin-users";
import {
  kindLabel,
  presenceTone,
  roleLabel,
  statusLabel,
  statusOf,
  statusTone,
  type Translate,
} from "./labels";

/** Dot-path lookup against the English messages, the way the provider does it. */
function resolve(messages: unknown, key: string): string | undefined {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

const t: Translate = (key) => resolve(en, key) ?? key;

const account = (overrides: Partial<AdminUser> = {}): AdminUser => ({
  id: "u1",
  email: "user@example.com",
  name: "A User",
  tenantId: "tenant-1",
  role: "USER",
  createdAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

describe("statusOf", () => {
  it("treats a missing status as approved", () => {
    // The column postdates the first accounts. Reading absence as PENDING would
    // show every user created before the approval gate as awaiting approval.
    expect(statusOf(account())).toBe("APPROVED");
    expect(statusOf(account({ status: "" }))).toBe("APPROVED");
  });

  it("normalises case so a lowercase row still matches a branch", () => {
    expect(statusOf(account({ status: "pending" }))).toBe("PENDING");
    expect(statusOf(account({ status: "Rejected" }))).toBe("REJECTED");
  });
});

describe("statusLabel", () => {
  it("names the three states a row can be in", () => {
    expect(statusLabel(t, "APPROVED")).toBe("Approved");
    expect(statusLabel(t, "PENDING")).toBe("Awaiting approval");
    expect(statusLabel(t, "REJECTED")).toBe("Rejected");
  });

  it("reads an unknown state as approved rather than inventing one", () => {
    // The only other state the backend can add is one this page cannot explain;
    // the safe reading is the one that does not imply a lockout.
    expect(statusLabel(t, "SUSPENDED")).toBe("Approved");
  });
});

describe("roleLabel", () => {
  it("names all three roles the backend can return", () => {
    expect(roleLabel(t, "USER")).toBe("User");
    expect(roleLabel(t, "ADMIN")).toBe("Admin");
    expect(roleLabel(t, "OWNER")).toBe("Owner");
  });

  it("falls back to the least-privileged name for anything else", () => {
    // A blank cell reads as a rendering bug; claiming a role the account does
    // not have would be worse.
    expect(roleLabel(t, "AUDITOR")).toBe("User");
    expect(roleLabel(t, "")).toBe("User");
  });
});

describe("kindLabel", () => {
  it("names the three kinds the catalog uses", () => {
    expect(kindLabel(t, "text")).toBe("text");
    expect(kindLabel(t, "vision")).toBe("vision");
    expect(kindLabel(t, "snapshot")).toBe("snapshot");
  });

  it("falls back to text for a kind it does not know", () => {
    expect(kindLabel(t, "audio")).toBe("text");
  });
});

describe("badge tones", () => {
  it("gives each approval state its own colour", () => {
    const approved = statusTone("APPROVED");
    const rejected = statusTone("REJECTED");
    const waiting = statusTone("PENDING");
    expect(new Set([approved, rejected, waiting]).size).toBe(3);
    // Theme tokens, not palette steps: a tenant that re-themes the application
    // re-themes these badges with it.
    expect(approved).toContain("accent");
    expect(rejected).toContain("error");
    expect(waiting).toContain("warning");
  });

  it("shows an unknown state as waiting, not as approved", () => {
    // The badge is the accent only for a state this page can name.
    expect(statusTone("SUSPENDED")).toBe(statusTone("PENDING"));
  });

  it("distinguishes a model on disk from one that is missing", () => {
    expect(presenceTone(true)).toContain("accent");
    expect(presenceTone(false)).toContain("text-secondary");
    expect(presenceTone(true)).not.toBe(presenceTone(false));
  });
});
