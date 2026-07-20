/**
 * chat-view-dropdown.test.tsx — the classic layout's chat bar.
 *
 * Upstream Elysia had a button at the left of the chat bar that named the
 * current view and opened the list of the others. This is that button: the
 * trigger always shows where the reader is, and the menu is the way to the
 * other two views.
 *
 * The menu itself only exists once it is open, so what a rendering can pin is
 * the trigger: the name of the current view, and the fact that the trigger
 * says what it does.
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LocalizationProvider } from "@/contexts/localization-context";
import { ChatViewDropdown } from "./chat-view-dropdown";
import type { ChatViewMode } from "./chat-mode-bar";

function markup(mode: ChatViewMode): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">
      <ChatViewDropdown
        mode={mode}
        onSelectMode={() => {}}
        reasoningAvailable
        conversationAvailable
      />
    </LocalizationProvider>,
  );
}

describe("the chat view dropdown", () => {
  it("names the view the reader is in", () => {
    expect(markup("chat")).toContain("Chat");
    expect(markup("reasoning")).toContain("Reasoning");
  });

  it("says what it does", () => {
    expect(markup("chat")).toContain('aria-label="Switch view"');
  });

  it("is a dropdown, not a panel that slides", () => {
    // The slider's handle is the Enviria layout's; the classic layout has no
    // panel to slide and so no handle.
    expect(markup("chat")).not.toContain("rounded-b-lg");
    expect(markup("chat")).not.toContain("w-16");
  });

  it("sits above the empty state's overlay", () => {
    // The empty state paints an overlay across the whole view. A bar under it
    // would look present on screen and could not be opened — the browser gave
    // the click to the overlay instead of to the trigger.
    expect(markup("chat")).toContain("z-20");
  });

  it("leaves the conversation its own room under the bar", () => {
    // The bar bleeds over the page padding, so it gives back exactly what it
    // borrowed: the first message starts below the bar, not under it.
    expect(markup("chat")).toContain("mb-[var(--page-pad)]");
  });
});
