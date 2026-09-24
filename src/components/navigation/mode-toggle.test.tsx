/**
 * mode-toggle.test.tsx — the sidebar's local/cloud switch.
 *
 * The switch is the one control a reader has over the mode their tenant runs
 * in, and a tenant may take it away: Settings → Agent hides it for every
 * reader of that tenancy. A hidden switch is not a greyed-out one — the
 * sidebar shows no mode control at all — so the component renders nothing at
 * all rather than something the reader can still press.
 *
 * The mode itself comes from the shared context, which is where the backend's
 * answer arrives; these cases pin what the component does with it.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ModeContext } from "@/contexts/mode-context";
import { ToastContext } from "@/contexts/toast-context";
import ModeToggle from "./mode-toggle";

/** The switch, with the tenant's answer about it. */
function render(showModeSwitch: boolean): string {
  return renderToStaticMarkup(
    <ModeContext.Provider
      value={{
        mode: "local",
        switching: false,
        loading: false,
        showModeSwitch,
        switchMode: async () => false,
        refresh: async () => {},
      }}
    >
      <ToastContext.Provider
        value={{ showWarningToast: () => {} } as unknown as React.ContextType<typeof ToastContext>}
      >
        <ModeToggle />
      </ToastContext.Provider>
    </ModeContext.Provider>,
  );
}

describe("the sidebar's mode switch", () => {
  it("offers both modes when the tenant keeps the switch", () => {
    const markup = render(true);
    expect(markup).toContain("Offline — Locale");
    expect(markup).toContain("Online — Cloud");
  });

  it("shows nothing at all when the tenant took the switch away", () => {
    // Not a disabled control and not an empty frame: the sidebar has no mode
    // control, so the reader is not invited to try.
    expect(render(false)).toBe("");
  });
});
