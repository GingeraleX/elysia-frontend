/**
 * upgrade-dialog.test.tsx — the dialog that answers a refused turn.
 *
 * A turn refused by the guest quota is a normal outcome, not a crash: the
 * reader has to be told which quota ran out, how big it is and when it comes
 * back, and then be offered the way past it. A dialog that says only "a limit
 * was reached" names no limit, and a reader cannot act on a quota they cannot
 * see — so the facts are asserted here, along with the two actions a reader
 * can take.
 *
 * The frame around the content is Radix's, and Radix draws its content
 * through a portal — a static render has no document to draw it into. The
 * content is therefore a component of its own, and this file renders that.
 * What the frame does is read from the source: upstream's dialog suppresses
 * Escape and hides its close button, so that a reader who cannot decide has
 * no way out. Ours keeps both.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

import { QuotaDialogBody, resetTimeOf, upgradeDialogFor } from "./upgrade-dialog";
import { readSource, withoutComments } from "../../../tests/support/source-scan";

/** The quota a guest's turn was refused by. */
const quota = {
  limit: 50,
  resets_at: "2026-11-10T00:00:00.000Z",
  scope: "device" as "device" | "ip" | "none",
};

/** The dialog's content, rendered. */
function body(overrides: Partial<typeof quota> = {}): string {
  return renderToStaticMarkup(
    <QuotaDialogBody quota={{ ...quota, ...overrides }} onSignIn={() => {}} onDismiss={() => {}} />,
  );
}

/** How many times a needle sits in a string. */
function count(needle: string, html: string): number {
  return html.split(needle).length - 1;
}

describe("the quota dialog", () => {
  it("names the quota that ran out", () => {
    const html = body();
    expect(html).toContain("dialog.quota.limitLabel");
    expect(html).toContain('value="50"');
  });

  it("says when the quota comes back", () => {
    const html = body();
    expect(html).toContain("dialog.quota.resetsLabel");
    expect(html).toContain('value="00:00"');
  });

  it("says which counter ran out", () => {
    // A device and a network are counted apart, so the counter that tripped is
    // part of the answer: a reader who clears their storage still shares the
    // budget of everyone behind the same address.
    expect(body({ scope: "device" })).toContain("dialog.quota.scopeDevice");
    expect(body({ scope: "ip" })).toContain("dialog.quota.scopeIp");
  });

  it("names no counter when none tripped", () => {
    // A quota with no counter behind it names no counter: the line is absent
    // rather than filled with a guess.
    const html = body({ scope: "none" });
    expect(html).not.toContain("dialog.quota.scopeDevice");
    expect(html).not.toContain("dialog.quota.scopeIp");
  });

  it("offers the way past the limit", () => {
    const html = body();
    expect(html).toContain("dialog.quota.notice");
    expect(html).toContain("dialog.quota.signIn");
    expect(html).toContain("dialog.quota.dismiss");
  });

  it("is reachable with the keyboard", () => {
    const html = body();
    // Both actions are real buttons, and neither of them submits anything.
    expect(count("<button", html)).toBe(2);
    expect(count('type="button"', html)).toBe(2);
  });

  it("is drawn with the shared library rather than with frames of its own", () => {
    const source = readSource("src/features/chat/upgrade-dialog.tsx");
    for (const kit of ["panel", "notice", "field", "status"]) {
      expect(source).toContain(`components/ui/${kit}`);
    }
    // And the elements themselves: a file that imports the library and draws
    // a frame of its own is the defect the rule is about.
    for (const element of ["<Panel", "<TextField", "<Notice", "<StatusPill"]) {
      expect(source).toContain(element);
    }
  });

  it("closes with Escape rather than trapping the reader", () => {
    // Upstream's dialog prevents the Escape key and the click outside, and
    // hides its close button — a reader who cannot decide is left with no way
    // out. Ours keeps the key, and the frame hands the close to the dismiss.
    const source = withoutComments(readSource("src/features/chat/upgrade-dialog.tsx"));
    expect(source).not.toContain("onEscapeKeyDown");
    expect(source).not.toContain("onInteractOutside");
    expect(source).toContain("onOpenChange");
  });

  it("is opened by the refusal that named the quota", () => {
    // The chain that opens it: the conversation provider hands the quota to
    // the session, and the chat page draws the dialog from it.
    const provider = readSource("src/contexts/conversation/provider.tsx");
    const page = readSource("src/views/chat-page.tsx");
    expect(provider).toContain("quotaExhausted: enableUpgradeDialog");
    expect(page).toContain("<QuotaDialogHost");
  });

  it("is kept by the session as the quota itself, and only until it is dismissed", () => {
    // The session holds the quota and not a flag: a flag carries no limit, and
    // the dialog names the limit that ran out. The dismiss clears it, so the
    // dialog does not come back with the next turn.
    const context = readSource("src/contexts/session/context.ts");
    const provider = readSource("src/contexts/session/provider.tsx");
    expect(context).toContain("upgradeQuota: QuotaPayload | null");
    expect(provider).toContain("setUpgradeQuota(quota)");
    expect(provider).toContain("setUpgradeQuota(null)");
  });
});

describe("the dialog a refusal opens", () => {
  it("is the dialog when a quota was refused", () => {
    // The refusal is what opens the dialog, and it is what says which quota the
    // dialog names: a refusal that carried no quota opens nothing, because
    // there is no limit to show.
    const element = upgradeDialogFor(
      quota,
      () => {},
      () => {},
    );
    expect(element).not.toBeNull();
    expect(element?.props.quota).toEqual(quota);
  });

  it("is nothing when no quota was refused", () => {
    // An ordinary failure is not a quota. The dialog must not open for one.
    expect(
      upgradeDialogFor(
        null,
        () => {},
        () => {},
      ),
    ).toBeNull();
  });
});

describe("the reset of a quota", () => {
  it("is the hour it rolls over, in UTC", () => {
    expect(resetTimeOf("2026-11-10T00:00:00.000Z")).toBe("00:00");
    expect(resetTimeOf("2026-11-10T13:45:00.000Z")).toBe("13:45");
  });

  it("is empty when the reset cannot be read", () => {
    expect(resetTimeOf("not a date")).toBe("");
  });
});
