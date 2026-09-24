/**
 * chat-blob-backdrop.test.tsx — the theme's chat-blob switch, honoured.
 *
 * The switch existed before the fix: the Theme page wrote it, the backend
 * stored it, and the default theme shipped it as `false`. Nothing read it. The
 * chat mounted its sphere unconditionally, so the editor's "Chat Empty-State
 * Blob" switch was a switch with no consequence — turning it off left the blob
 * in the chat window's background exactly where it was.
 *
 * These cases pin the switch to the screen: with it off the chat area paints
 * no blob at all, and with it on the blob and its scene are both mounted.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeContext } from "@/features/theme/theme-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import type { TenantTheme } from "@/domain/theme";
import { ChatBlobBackdrop } from "./chat-blob-backdrop";

/** A theme whose only departure from the default is the chat-blob switch. */
function themeWith(showBlobInChat: boolean): TenantTheme {
  return {
    ...DEFAULT_THEME,
    components: { ...DEFAULT_THEME.components, showBlobInChat },
  };
}

/** The backdrop as the browser receives it, for a given switch position. */
function render(showBlobInChat: boolean): string {
  return renderToStaticMarkup(
    <ThemeContext.Provider
      value={{
        theme: themeWith(showBlobInChat),
        isLoading: false,
        updateSection: () => {},
        resetToTenantDefault: () => {},
        saveUserOverride: async () => {},
        clearUserOverride: () => {},
        setColorMode: () => {},
        hasUnsavedChanges: false,
      }}
    >
      <ChatBlobBackdrop layerClassName="layer" sphereClassName="sphere">
        <span data-testid="scene" />
      </ChatBlobBackdrop>
    </ThemeContext.Provider>,
  );
}

describe("the chat area's blob", () => {
  it("is not painted when the theme's chat-blob switch is off", () => {
    const html = render(false);
    expect(html).not.toContain("chat-blob-backdrop");
    // The scene must not even be mounted: the blob is a WebGL canvas, and a
    // hidden one would still cost a context and a frame loop.
    expect(html).not.toContain('data-testid="scene"');
  });

  it("is painted when the theme's chat-blob switch is on", () => {
    const html = render(true);
    expect(html).toContain("chat-blob-backdrop");
    expect(html).toContain('data-testid="scene"');
  });

  it("keeps the caller's layout classes on both layers", () => {
    const html = render(true);
    expect(html).toContain('class="layer"');
    expect(html).toContain('class="sphere"');
  });
});
