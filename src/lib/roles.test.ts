/**
 * roles.test.ts — who may open the owner's views.
 *
 * The role check was written out in five places and the copies disagreed
 * about casing, so a reader whose role was spelled differently could be let
 * in by one gate and out by another. These cases pin the one comparison every
 * gate now uses.
 */
import { describe, expect, it } from "bun:test";
import { isAdminRole, isOwnerRole } from "./roles";

describe("the owner's own views", () => {
  it("are open to the owner", () => {
    expect(isOwnerRole("OWNER")).toBe(true);
  });

  it("are closed to a tenant admin", () => {
    expect(isOwnerRole("ADMIN")).toBe(false);
    expect(isOwnerRole("USER")).toBe(false);
    expect(isOwnerRole("GUEST")).toBe(false);
  });

  it("are closed to a reader with no role at all", () => {
    expect(isOwnerRole(undefined)).toBe(false);
    expect(isOwnerRole(null)).toBe(false);
    expect(isOwnerRole("")).toBe(false);
  });

  it("do not depend on how the role is spelled", () => {
    // The role travels through a token and a localStorage entry on its way
    // here; a gate that depends on the spelling is a gate that can fail open.
    expect(isOwnerRole("owner")).toBe(true);
    expect(isOwnerRole(" Owner ")).toBe(true);
  });
});

describe("the tenant's administrative views", () => {
  it("are open to an admin and to the owner", () => {
    expect(isAdminRole("ADMIN")).toBe(true);
    expect(isAdminRole("OWNER")).toBe(true);
  });

  it("are closed to everybody else", () => {
    expect(isAdminRole("USER")).toBe(false);
    expect(isAdminRole("GUEST")).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
    expect(isAdminRole(null)).toBe(false);
  });
});
