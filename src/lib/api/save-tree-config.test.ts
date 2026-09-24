/**
 * save-tree-config.test.ts — what the chat configuration panel actually saves.
 *
 * The panel edits a conversation, not the tenant. Its payload carried the four
 * persona fields and nothing else, so a setting toggled there was dropped on the
 * way out: the backend merged an empty object and the conversation kept running
 * on the tenant's value.
 *
 * These cases pin both halves of that boundary — the conversation-scoped setting
 * travels, and the models, credentials and connection settings never do.
 */
import { beforeEach, describe, expect, it, mock } from "bun:test";

/** The body of the one POST this module makes. */
let posted: Record<string, unknown> | null = null;

const reply = {
  data: {
    config: {
      id: "tree-1",
      name: "Tree",
      style: "",
      agent_description: "",
      end_goal: "",
      branch_initialisation: "one_branch",
      settings: { CROSS_SESSION_RECALL: true },
    },
    overridden: true,
  },
  error: null,
};

void mock.module("@/lib/eden", () => ({
  api: {
    tree: {
      config: () => () => ({
        post: async (body: Record<string, unknown>) => {
          posted = body;
          return reply;
        },
      }),
    },
  },
}));

const { saveTreeConfig } = await import("./save-tree-config");

const persona = {
  style: "concise",
  agent_description: "an agent",
  end_goal: "answer",
  branch_initialisation: "one_branch",
};

describe("saving the conversation's configuration", () => {
  beforeEach(() => {
    posted = null;
  });

  it("sends the conversation's cross-session recall setting", async () => {
    await saveTreeConfig("u1", "c1", { ...persona, settings: { CROSS_SESSION_RECALL: true } });
    expect(posted?.settings).toEqual({ CROSS_SESSION_RECALL: true });
  });

  it("sends the setting when it is off, not only when it is on", async () => {
    // Omitting a false would leave the tenant's true in force: the reader could
    // scope recall to this conversation but never scope it back out.
    await saveTreeConfig("u1", "c1", { ...persona, settings: { CROSS_SESSION_RECALL: false } });
    expect(posted?.settings).toEqual({ CROSS_SESSION_RECALL: false });
  });

  it("still sends the persona fields beside the setting", async () => {
    await saveTreeConfig("u1", "c1", { ...persona, settings: { CROSS_SESSION_RECALL: true } });
    expect(posted).toEqual({ ...persona, settings: { CROSS_SESSION_RECALL: true } });
  });

  it("saves a persona-only override without inventing a settings object", async () => {
    await saveTreeConfig("u1", "c1", persona);
    expect(posted).toEqual(persona);
  });

  it("returns the saved setting decoded, so the panel shows what was stored", async () => {
    const saved = await saveTreeConfig("u1", "c1", {
      ...persona,
      settings: { CROSS_SESSION_RECALL: true },
    });
    expect(saved.config?.settings.CROSS_SESSION_RECALL).toBe(true);
    expect(saved.overridden).toBe(true);
  });
});
