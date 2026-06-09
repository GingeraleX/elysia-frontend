/**
 * The two colour treatments the models editor uses for "cloud" and "local".
 *
 * Three class strings are chosen the same way in four places — the tab switcher's
 * selected chip, the switch button, the API-key hint, and the callouts. Keeping
 * them in one table is what stops the hint and the button from drifting apart the
 * next time the palette changes.
 */

export type ModeTone = {
  /** Border for a tinted panel. */
  border: string;
  /** Text colour for the mode's accent. */
  text: string;
  /** Background for a tinted panel. */
  background: string;
};

const CLOUD: ModeTone = {
  border: "border-highlight/40",
  text: "text-highlight",
  background: "bg-highlight/10",
};

const LOCAL: ModeTone = {
  border: "border-accent/40",
  text: "text-accent",
  background: "bg-accent/10",
};

/** The tone for the tab currently being viewed. */
export function modeTone(isCloud: boolean): ModeTone {
  return isCloud ? CLOUD : LOCAL;
}
