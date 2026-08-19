/**
 * app-shell.test.ts — the conversation provider can write the address bar.
 *
 * ConversationProvider reads changePage from RouterContext to put
 * `?conversation=` on the URL when a conversation is selected. It only gets a
 * working changePage when RouterProvider sits ABOVE it in the tree; below it,
 * the context hands back its no-op default. The composition shipped with the
 * order reversed, so selecting a conversation never wrote the URL, and the
 * selection effect — finding no id in the address — kept reopening the newest
 * conversation, which is the one still streaming. Moving away from an answer
 * being written snapped straight back to it.
 *
 * This is a property of the composition, not of a component: rendering either
 * provider on its own cannot reveal it, and there is no DOM in the test runner
 * to drive a click through the whole stack. So the guard reads the source, with
 * comments stripped — the docblock above the fix names both providers and would
 * otherwise satisfy the scan.
 */

import { describe, expect, it } from "bun:test";
import { readSource, withoutComments } from "../../tests/support/source-scan";

/**
 * The AppProviders composition, isolated from the rest of the file.
 *
 * The sign-in branch renders its own RouterProvider earlier in the file; that
 * one wraps no ConversationProvider and is not the composition under test.
 * Slicing from AppProviders leaves exactly the tree the signed-in app mounts.
 */
function appProvidersComposition(): string {
  const code = withoutComments(readSource("src/components/app-shell.tsx"));
  const start = code.indexOf("function AppProviders");
  expect(start).toBeGreaterThanOrEqual(0);
  return code.slice(start);
}

describe("the conversation provider's place in the tree", () => {
  it("sits inside RouterProvider, so selecting a conversation writes the URL", () => {
    const code = appProvidersComposition();
    const routerOpen = code.search(/<RouterProvider\b/);
    const conversationOpen = code.search(/<ConversationProvider\b/);
    const conversationClose = code.indexOf("</ConversationProvider>");
    const routerClose = code.indexOf("</RouterProvider>");

    expect(routerOpen).toBeGreaterThanOrEqual(0);
    expect(conversationOpen).toBeGreaterThanOrEqual(0);
    // RouterProvider opens before ConversationProvider and closes after it:
    // it is an ancestor, not a sibling or a descendant.
    expect(routerOpen).toBeLessThan(conversationOpen);
    expect(conversationClose).toBeLessThan(routerClose);
  });
});
