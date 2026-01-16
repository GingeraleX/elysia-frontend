import { DecisionTreeNode } from "@/app/types/objects";

/**
 * Helpers that map a stored conversation onto the decision tree.
 *
 * The flow view is rebuilt from the transcript every time a conversation is
 * opened, and the transcript only records which tool ran per turn. These
 * helpers replay that onto the tree exactly like the live `tree_update`
 * payloads do, so a reloaded conversation shows the same highlighted path it
 * showed while the answer was streaming.
 */

export interface StoredTurnMeta {
  tool?: string;
  tool_node?: string;
  tool_message?: string;
  reasoning?: string;
}

/** Mark the branch a stored turn took (root option + its leaf). */
export function markStoredTurn(
  tree: DecisionTreeNode,
  turn: StoredTurnMeta
): DecisionTreeNode {
  const tool = turn?.tool;
  const branch = tool ? tree.options?.[tool] : undefined;
  if (!tool || !branch) return tree;

  const branchOptions = branch.options ?? {};
  const leafId =
    turn.tool_node && branchOptions[turn.tool_node]
      ? turn.tool_node
      : `${tool}_text_response`;
  // Older transcripts only carry the decision reasoning; it still describes why
  // this branch ran, so it doubles as the node text.
  const nodeText = turn.tool_message || turn.reasoning || "";

  return {
    ...tree,
    blocked: true,
    options: {
      ...tree.options,
      [tool]: {
        ...branch,
        choosen: true,
        blocked: true,
        reasoning: nodeText,
        options: branchOptions[leafId]
          ? {
              ...branchOptions,
              [leafId]: { ...branchOptions[leafId], choosen: true, reasoning: "" },
            }
          : branchOptions,
      },
    },
  };
}

/** A copy of the decision tree with no chosen branch: a turn that hasn't run. */
export function hasChosenBranch(tree: DecisionTreeNode | null | undefined): boolean {
  const walk = (node: DecisionTreeNode | null | undefined): boolean => {
    if (!node) return false;
    if (node.choosen) return true;
    return Object.values(node.options ?? {}).some(walk);
  };
  return Object.values(tree?.options ?? {}).some(walk);
}

/**
 * One tree per user turn, each carrying its highlighted branch and the prompt
 * as its name.
 *
 * Every turn gets an independent deep copy: the trees are rendered side by side
 * and mutations must never leak between them (the previous shallow copy shared
 * the options object with `base_tree`).
 */
export function buildTreesForHistory(
  tree: DecisionTreeNode,
  messages: { type?: string; query_id?: string; payload?: unknown }[],
  rawRebuild: any[] = []
): DecisionTreeNode[] {
  const metaByQueryId = new Map<string, StoredTurnMeta>();
  for (const entry of rawRebuild) {
    if (entry?.role === "assistant" && typeof entry.query_id === "string") {
      metaByQueryId.set(entry.query_id, entry as StoredTurnMeta);
    }
  }

  const prompts = messages
    .filter((m) => m?.type === "user_prompt")
    .map((m) => ({
      query_id: m.query_id ?? "",
      prompt: String((m.payload as { prompt?: string } | undefined)?.prompt ?? ""),
    }))
    .filter((p) => p.prompt);

  return prompts.map((p) => {
    const clone = JSON.parse(JSON.stringify(tree)) as DecisionTreeNode;
    clone.name = p.prompt;
    return markStoredTurn(clone, metaByQueryId.get(p.query_id) ?? {});
  });
}
