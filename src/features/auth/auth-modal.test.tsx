/**
 * auth-modal.test.tsx — the invite link's registration branch.
 *
 * An invite carries its token in the query string. The modal must land on
 * the register tab, explain that a workspace admin will approve the account,
 * and hide the company field — an invited account joins an existing tenant,
 * there is no company to found. Without a token the public form is unchanged.
 */
import { afterEach, describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AuthModal } from "./auth-modal";
import { AuthContext } from "@/contexts/auth-context";
import { ToastContext } from "@/contexts/toast-context";
import { ThemeContext } from "@/features/theme/theme-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import { readSource, withoutComments } from "../../../tests/support/source-scan";

const auth = {
  user: null,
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

const theme = {
  theme: DEFAULT_THEME,
  isLoading: false,
  updateSection: () => {},
  resetToTenantDefault: () => {},
  saveUserOverride: async () => {},
  clearUserOverride: () => {},
  setColorMode: () => {},
  hasUnsavedChanges: false,
} as unknown as React.ContextType<typeof ThemeContext>;

function markup(): string {
  return renderToStaticMarkup(
    <ThemeContext.Provider value={theme}>
      <AuthContext.Provider value={auth}>
        <ToastContext.Provider value={toasts}>
          <AuthModal />
        </ToastContext.Provider>
      </AuthContext.Provider>
    </ThemeContext.Provider>,
  );
}

const originalWindow = (globalThis as { window?: unknown }).window;
afterEach(() => {
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

function withSearch(search: string) {
  // react-dom-server probes a global window for event listeners once one
  // exists; the no-ops keep the stub from throwing while the modal reads
  // window.location.search for the invite token.
  (globalThis as { window?: unknown }).window = {
    location: { search, origin: "http://x" },
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}

describe("the auth modal's invite branch", () => {
  it("without a token keeps the public form: login tab, no invite notice", () => {
    const html = markup();
    expect(html).toContain('id="login-email"');
    expect(html).not.toContain('id="register-email"');
    expect(html).not.toContain("auth.invitedNotice");
  });

  it("with a token lands on register, explains the approval, and hides the company field", () => {
    withSearch("?invite=some-token");
    const html = markup();
    expect(html).toContain("auth.invitedNotice");
    expect(html).toContain('id="register-email"');
    expect(html).not.toContain('id="company"');
    expect(html).not.toContain('id="login-email"');
  });

  it("ignores a blank invite parameter", () => {
    withSearch("?invite=%20%20");
    const html = markup();
    expect(html).not.toContain("auth.invitedNotice");
    expect(html).toContain('id="login-email"');
    expect(html).not.toContain('id="register-email"');
  });
});

/**
 * The registration's own feedback.
 *
 * A public signup lands in PENDING and the form is replaced by an
 * explanation, but the click that submitted it was answered by nothing: no
 * toast, no motion, no sign the request had gone anywhere. A reader who has
 * just typed an email and a password is owed one clear sentence about what
 * happens next, and it has to arrive in their language.
 *
 * A scan rather than a render: the toast is fired from a submit handler, and
 * this package renders to static markup, where no handler ever runs.
 */
describe("the auth modal's registration feedback", () => {
  const code = withoutComments(readSource("src/features/auth/auth-modal.tsx"));

  it("answers a registration with a toast", () => {
    expect(code).toContain("showSuccessToast(");
    expect(code).toContain('t("auth.registrationReceived")');
  });

  it("fires the toast only for an account that is waiting for a reviewer", () => {
    // The toast is for the pending account: an allowlisted signup walks
    // straight in, and telling that reader it will be reviewed would be a lie.
    const pending = code.indexOf("if (result.pending)");
    const toast = code.indexOf("showSuccessToast(");
    expect(pending).toBeGreaterThan(-1);
    expect(toast).toBeGreaterThan(pending);
  });

  it("says who has to look at the account, in the reader's language", () => {
    expect(code).toContain('"auth.pendingApprovalBody"');
    expect(code).toContain('"auth.pendingInviteBody"');
  });
});
