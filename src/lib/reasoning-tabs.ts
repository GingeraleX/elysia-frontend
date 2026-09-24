/**
 * The pages of the reasoning panel.
 *
 * The panel was two views — the reasoning view for whoever asked the question
 * and the inspector for whoever owns the deployment — and each kept its own
 * list of what it could show. One panel keeps one list, here, so the order, the
 * landing page and the owner's gate are decided once.
 *
 * It is a pure module because the gate is a rule, not a layout: a component
 * that decides who may read the prompts is a component whose rule cannot be
 * tested without rendering it.
 */

/** The pages, in the order the strip shows them. */
export const REASONING_TABS = ["flow", "overview", "evidence", "timing", "prompts"] as const;

/** One page of the panel. */
export type ReasoningTab = (typeof REASONING_TABS)[number];

/**
 * Where the reader lands.
 *
 * The flow is the picture of the path the turn took, and it is the one page
 * that needs no vocabulary to read: a lit branch is a decision, whatever the
 * tool at the end of it was called.
 */
export const DEFAULT_REASONING_TAB: ReasoningTab = "flow";

/**
 * The pages that dissect a turn rather than explain it.
 *
 * The waterfall names the models and the prompts are the verbatim request
 * bodies, so both are the deployment owner's material. The backend guards the
 * raw read on its own; this is what keeps the pages out of the strip for
 * everyone else, rather than offering them and refusing.
 */
const OWNER_ONLY_TABS: readonly ReasoningTab[] = ["timing", "prompts"];

/** The label of each page. A total map: a page without one would show its id. */
export const REASONING_TAB_LABELS: Record<ReasoningTab, string> = {
  flow: "chat.reasoningFlow",
  overview: "chat.reasoningOverview",
  evidence: "chat.reasoningEvidence",
  timing: "chat.reasoningTiming",
  prompts: "chat.reasoningPrompts",
};

/** What the panel knows about the reader and the conversation. */
export interface ReasoningScope {
  /** The reader owns the deployment. */
  isOwner: boolean;
  /** There is a graph to draw — a routed turn, or the available one. */
  hasFlow: boolean;
}

/** The pages this reader may open, in order. */
export function visibleReasoningTabs({ isOwner, hasFlow }: ReasoningScope): ReasoningTab[] {
  return REASONING_TABS.filter((tab) => {
    if (tab === "flow") return hasFlow;
    return isOwner || !OWNER_ONLY_TABS.includes(tab);
  });
}

/**
 * The page to show, given the one that was asked for.
 *
 * A role can change under an open panel and a conversation can lose its graph,
 * so a page that was offered a moment ago may not be offered now. It resolves
 * to the first page that is, rather than to a blank body.
 */
export function resolveReasoningTab(tab: ReasoningTab, scope: ReasoningScope): ReasoningTab {
  const visible = visibleReasoningTabs(scope);
  if (visible.includes(tab)) return tab;
  return visible[0] ?? DEFAULT_REASONING_TAB;
}
