/**
 * members-panel.test.tsx — the Access panel's members & invites surface.
 *
 * Static markup, the pattern the other section tests use: the panel must
 * offer the invite action and the animated-expansion toggle, say how many
 * members wait for approval, and keep the member list collapsed until asked
 * — the matrix below stays the focus of the page.
 */
import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MembersPanel from "./members-panel";
import { AuthContext } from "@/contexts/auth-context";
import { ToastContext } from "@/contexts/toast-context";
import type { TenantUser } from "@/lib/api/collection-access";

const auth = {
  user: { id: "admin-a" },
  isLoading: false,
  isGuest: false,
  login: async () => {},
  register: async () => ({ pending: false, message: "" }),
  logout: () => {},
  continueAsGuest: () => {},
} as unknown as React.ContextType<typeof AuthContext>;

const toasts = {
  showErrorToast: () => {},
  showSuccessToast: () => {},
} as unknown as React.ContextType<typeof ToastContext>;

const member = (overrides: Partial<TenantUser> = {}): TenantUser => ({
  id: "u1",
  email: "u1@example.test",
  name: null,
  role: "USER",
  status: "APPROVED",
  ...overrides,
});

function markup(users: TenantUser[], loading = false): string {
  return renderToStaticMarkup(
    <AuthContext.Provider value={auth}>
      <ToastContext.Provider value={toasts}>
        <MembersPanel users={users} loading={loading} onChanged={() => {}} />
      </ToastContext.Provider>
    </AuthContext.Provider>,
  );
}

describe("the members & invites panel", () => {
  it("offers the invite action and the member-manager expansion", () => {
    const html = markup([member()]);
    expect(html).toContain("settings.access.members.title");
    expect(html).toContain("settings.access.members.invite");
    expect(html).toContain("settings.access.members.manage");
    expect(html).toContain('aria-expanded="false"');
  });

  it("counts the members and flags the ones awaiting approval", () => {
    const html = markup([
      member(),
      member({ id: "u2", status: "PENDING" }),
      member({ id: "u3", status: "PENDING" }),
      member({ id: "admin-a", role: "ADMIN" }),
    ]);
    expect(html).toContain("settings.access.members.count");
    expect(html).toContain("settings.access.members.pendingCount");
  });

  it("does not flag pending when every member is approved", () => {
    expect(markup([member()])).not.toContain("settings.access.members.pendingCount");
  });

  it("keeps the member rows out of the page until the expansion is opened", () => {
    const html = markup([member({ email: "hidden@example.test" })]);
    expect(html).not.toContain("hidden@example.test");
    expect(html).not.toContain("settings.access.members.approve");
  });
});
