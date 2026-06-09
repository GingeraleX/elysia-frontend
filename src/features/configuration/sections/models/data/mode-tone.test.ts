/**
 * mode-tone.test.ts — the cloud/local colour pair.
 *
 * Four places in the editor tint themselves for the mode being viewed: the tab
 * chip, the switch button, the API-key hint and the callouts. They used to choose
 * their three class strings independently, which is how the hint ended up one
 * shade off the button. There is one table now, and this is it.
 */

import { describe, expect, it } from "bun:test";
import { modeTone } from "./mode-tone";

describe("modeTone", () => {
  it("gives the cloud tab the highlight hue", () => {
    const tone = modeTone(true);
    expect(tone.text).toBe("text-highlight");
    expect(tone.border).toBe("border-highlight/40");
    expect(tone.background).toBe("bg-highlight/10");
  });

  it("gives the local tab the accent hue", () => {
    const tone = modeTone(false);
    expect(tone.text).toBe("text-accent");
    expect(tone.border).toBe("border-accent/40");
    expect(tone.background).toBe("bg-accent/10");
  });

  it("never returns the same hue for both modes", () => {
    expect(modeTone(true)).not.toEqual(modeTone(false));
  });

  it("keeps the three classes on the same hue", () => {
    // A text-highlight panel with a border-accent frame is the bug this prevents.
    for (const [isCloud, hue] of [
      [true, "highlight"],
      [false, "accent"],
    ] as [boolean, string][]) {
      const tone = modeTone(isCloud);
      for (const value of Object.values(tone)) expect(value).toContain(hue);
    }
  });

  it("returns a stable object (callers compare by value)", () => {
    expect(modeTone(true)).toEqual(modeTone(true));
  });
});
