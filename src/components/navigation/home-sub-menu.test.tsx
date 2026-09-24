/**
 * home-sub-menu.test.tsx — the sidebar's list of saved conversations.
 *
 * The list used to end at whatever the backend's first page happened to be, with
 * nothing on screen to say so: a reader with sixty conversations saw twenty-five
 * and had no way to reach the rest. These assertions are about the row that
 * loads the next page — that it appears only when there is one, that it counts
 * what is left, and that it cannot be pressed twice while it is fetching.
 *
 * The empty state is checked here too. "No conversations yet" had been in ten
 * bundles for as long as the list existed and was read by nothing, so a reader
 * whose history was genuinely empty was shown a heading over blank space.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LocalizationProvider } from "@/contexts/localization-context";
import { ConversationContext, defaultConversationContext } from "@/contexts/conversation/context";
import type { ConversationContextValue } from "@/contexts/conversation/context";
import type { SavedTreeData } from "@/domain/payloads";
import { SidebarProvider } from "../ui/sidebar";
import HomeSubMenu from "./home-sub-menu";

const tree = (title: string, updatedAt: string): SavedTreeData => ({
  title,
  last_update_time: updatedAt,
});

/** The list as a reader sees it: prose, not tags. */
function text(overrides: Partial<ConversationContextValue>, locale: "en" | "it" = "en"): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale={locale}>
      <SidebarProvider>
        <ConversationContext.Provider value={{ ...defaultConversationContext, ...overrides }}>
          <HomeSubMenu />
        </ConversationContext.Provider>
      </SidebarProvider>
    </LocalizationProvider>,
  )
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");
}

describe("the sidebar's conversation list", () => {
  it("shows the newest conversation first whatever order the pages arrived in", () => {
    const rendered = text({
      conversationPreviews: {
        old: tree("Older", "2026-11-01T10:00:00.000Z"),
        renamed: tree("Renamed since", "2026-11-13T10:00:00.000Z"),
        middle: tree("Middle", "2026-11-05T10:00:00.000Z"),
      },
    });
    expect(rendered.indexOf("Renamed since")).toBeLessThan(rendered.indexOf("Middle"));
    expect(rendered.indexOf("Middle")).toBeLessThan(rendered.indexOf("Older"));
  });

  it("offers the next page and counts what is left of the history", () => {
    const rendered = text({
      conversationPreviews: { c1: tree("Tax", "2026-11-13T10:00:00.000Z") },
      remainingConversations: 8,
    });
    expect(rendered).toContain("Load 8 more conversations");
  });

  it("says the last conversation in the singular", () => {
    const rendered = text({
      conversationPreviews: { c1: tree("Tax", "2026-11-13T10:00:00.000Z") },
      remainingConversations: 1,
    });
    expect(rendered).toContain("Load 1 more conversation ");
    expect(rendered).not.toContain("conversations");
  });

  it("offers no next page once the whole history is on screen", () => {
    const rendered = text({
      conversationPreviews: { c1: tree("Tax", "2026-11-13T10:00:00.000Z") },
      remainingConversations: 0,
    });
    expect(rendered).not.toContain("Load ");
  });

  it("cannot be pressed again while the next page is being fetched", () => {
    const markup = renderToStaticMarkup(
      <LocalizationProvider initialLocale="en">
        <SidebarProvider>
          <ConversationContext.Provider
            value={{
              ...defaultConversationContext,
              conversationPreviews: { c1: tree("Tax", "2026-11-13T10:00:00.000Z") },
              remainingConversations: 8,
              loadingMoreConversations: true,
            }}
          >
            <HomeSubMenu />
          </ConversationContext.Provider>
        </SidebarProvider>
      </LocalizationProvider>,
    );
    expect(markup).toContain("disabled");
    expect(markup).toContain("Loading conversations...");
    expect(markup).not.toContain("Load 8 more conversations");
  });

  it("says the history is empty rather than leaving a heading over nothing", () => {
    expect(text({})).toContain("No conversations yet.");
  });

  it("does not call the history empty while the first conversation is being made", () => {
    const rendered = text({ creatingNewConversation: true });
    expect(rendered).not.toContain("No conversations yet.");
    expect(rendered).toContain("Initializing conversation...");
  });

  it("names an untitled conversation in the reader's language", () => {
    // The backend stores an English placeholder as the title of a conversation
    // that has never been named; the list must show the reader's own words for
    // it, while a named conversation keeps the name it was given.
    const previews = {
      untitled: tree("New Conversation", "2026-11-13T10:00:00.000Z"),
      named: tree("Fatture di marzo", "2026-11-12T10:00:00.000Z"),
    };
    expect(text({ conversationPreviews: previews })).toContain("New Conversation");
    const italian = text({ conversationPreviews: previews }, "it");
    expect(italian).toContain("Nuova conversazione");
    expect(italian).not.toContain("New Conversation");
    expect(italian).toContain("Fatture di marzo");
  });

  it("marks the open conversation in the DOM, not only in its colours", () => {
    const markup = renderToStaticMarkup(
      <LocalizationProvider initialLocale="en">
        <SidebarProvider>
          <ConversationContext.Provider
            value={{
              ...defaultConversationContext,
              conversationPreviews: {
                open: tree("Open", "2026-11-13T10:00:00.000Z"),
                shut: tree("Shut", "2026-11-12T10:00:00.000Z"),
              },
              currentConversation: "open",
            }}
          >
            <HomeSubMenu />
          </ConversationContext.Provider>
        </SidebarProvider>
      </LocalizationProvider>,
    );
    expect(markup.match(/data-active="true"/g)).toHaveLength(1);
  });
});
