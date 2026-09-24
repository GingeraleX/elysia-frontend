/**
 * query-input.test.tsx — the composer's one button, in both of its states.
 *
 * While a turn is running the button is a stop, and it has to be *enabled*:
 * the send guard disables it, so a reader watching a long answer had no way to
 * end one. Idle it is a send button, disabled until there is something to send.
 *
 * The label follows the glyph. A screen reader told "Send" over a button that
 * stops the turn is told the opposite of what the button does, and the keyboard
 * hint beside it must go too — Enter does nothing while a turn is running.
 */

import { describe, expect, it, mock } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

// The composer reads the sidebar to centre itself and offers a preset picker;
// neither is what these cases are about, and both need providers a static
// render does not have.
void mock.module("@/components/ui/sidebar", () => ({
  useSidebar: () => ({ isMobile: false, open: true }),
}));
void mock.module("./preset-picker", () => ({ default: () => null }));
let layoutPreset: "default" | "enviria" = "default";
void mock.module("@/features/theme/theme-context", () => ({
  useTheme: () => ({ theme: { layout: { layoutPreset } } }),
}));

const { default: QueryInput } = await import("./query-input");

const render = (currentStatus: string) =>
  renderToStaticMarkup(
    <QueryInput
      handleSendQuery={() => {}}
      query_length={1}
      currentStatus={currentStatus}
      addDisplacement={() => {}}
      addDistortion={() => {}}
      conversationId="c1"
      onStop={() => {}}
    />,
  );

/** The composer's button — the only one it renders. */
const button = (html: string) => html.slice(html.indexOf("<button"));

describe("QueryInput — send and stop are one button", () => {
  it("is a disabled send button when nothing is running", () => {
    const idle = button(render(""));
    expect(idle).toContain('aria-label="chat.send"');
    expect(idle).toContain("disabled");
  });

  it("is an enabled stop button while a turn is running", () => {
    const busy = button(render("Thinking…"));
    expect(busy).toContain('aria-label="chat.stop"');
    expect(busy).not.toContain("disabled");
  });

  it("offers no keyboard hint while Enter cannot send", () => {
    expect(render("")).toContain("↵");
    expect(render("Thinking…")).not.toContain("↵");
  });
});

describe("QueryInput — the disclaimer follows the layout", () => {
  it("keeps the disclaimer under the composer in the classic layout", () => {
    layoutPreset = "default";
    expect(render("")).toContain("chat.disclaimer");
  });

  it("hides the disclaimer in the Enviria layout", () => {
    layoutPreset = "enviria";
    expect(render("")).not.toContain("chat.disclaimer");
    layoutPreset = "default";
  });
});
