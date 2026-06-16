import { describe, expect, it } from "bun:test";

import {
  applicationSourceFiles,
  importersOf,
  lineOf,
  readSource,
  withoutComments,
} from "../../../tests/support/source-scan";

/**
 * The debugging surface — and the decision that replaced it.
 *
 * Upstream's `components/debugging/` was six files. Four of them made up the
 * view — `debug.tsx`, `DebugChat.tsx`, `useDebug.ts` and `api.ts` — and that
 * half never worked: the frontend called `/api/get_debug` while the backend
 * served `/util/debug`, and the route behind it opened with `if tree.debug:`,
 * a flag the tree never sets. The other two were not the view at all — a
 * renderer of one message and the type of the payload — and they are kept
 * here, because the feedback view renders a thread with them and the endpoint
 * behind it answers.
 *
 * The four are replaced by the reasoning panel, its pages and the raw audit.
 * These cases are that decision made executable: the vocabulary of the replaced
 * surface stays out of the source, and everything that replaces it stays
 * reachable from the application.
 */

/**
 * The words the replaced surface was written in.
 *
 * Each is a name upstream used and Enviria does not: the endpoint its view
 * called, and the two types its payload was made of. The message type is not
 * among them — that one survived, and the feedback view still renders a thread
 * with it.
 */
const REPLACED_VOCABULARY = [
  { name: "the endpoint the replaced view called", pattern: /\bget_debug\b/ },
  { name: "the type of the replaced view's response", pattern: /\bDebugResponse\b/ },
  { name: "the type of one model's exchanges", pattern: /\bDebugModel\b/ },
];

/**
 * What stands in for the replaced surface.
 *
 * The evidence page answers "what did the agent see", the prompts page answers
 * "what did the model send and receive", and the overview answers "why did it
 * do that". Every module of them has to stay reachable, or the replacement is
 * a claim rather than a fact.
 */
const REPLACEMENT = [
  "src/features/chat/reasoning/reasoning-panel.tsx",
  "src/features/chat/reasoning/overview-tab.tsx",
  "src/features/chat/reasoning/evidence-tab.tsx",
  "src/features/chat/reasoning/timing-tab.tsx",
  "src/features/chat/reasoning/prompts-tab.tsx",
  "src/features/chat/reasoning/flow-tab.tsx",
  "src/features/chat/raw-audit-call.tsx",
];

/** The one module of upstream's folder that survived. */
const SURVIVOR = "src/features/debugging/debug-message.tsx";

describe("the debugging surface", () => {
  it("carries none of the vocabulary of the surface it replaced", () => {
    const offences: string[] = [];
    for (const file of applicationSourceFiles()) {
      const code = withoutComments(readSource(file));
      for (const { name, pattern } of REPLACED_VOCABULARY) {
        const match = pattern.exec(code);
        if (match) offences.push(`${file}:${lineOf(code, match.index)} — ${name}`);
      }
    }
    expect(offences).toEqual([]);
  });

  it("keeps every module of the replacement reachable", () => {
    const orphans = REPLACEMENT.filter((module) => importersOf(module).length === 0);
    expect(orphans).toEqual([]);
  });

  it("keeps the renderer of a message thread reachable", () => {
    expect(importersOf(SURVIVOR)).not.toEqual([]);
  });
});
