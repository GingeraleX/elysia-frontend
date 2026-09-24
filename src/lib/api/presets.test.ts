/**
 * presets.test.ts — how a stored preset graph is decoded, and what the editor may show.
 *
 * The node's identity is the **map key**: `PresetGraph.nodes` is keyed by node id,
 * and the backend normalises every node to `id: key` on the way in and rejects a
 * body whose `id` disagrees with its key (`invalid_node`). The client's decoder
 * instead required an `id` in the body and kept it as written, which produced two
 * graphs the editor can display but cannot save:
 *
 *  - a node with no `id` was dropped, while its edges stayed — so an old row, or
 *    one authored by a script, opens as a graph with edges pointing at nothing,
 *    and saving it fails with `unknown_endpoint` naming a node the user cannot see;
 *  - a node whose `id` disagreed with its key kept the stale id, and saving it
 *    fails with `invalid_node` naming an id the UI does not let anyone edit.
 *
 * The decoder now follows the backend's rule, so what the editor renders is what
 * the backend will accept.
 */
import { beforeEach, describe, expect, it, mock } from "bun:test";

// ── Eden double ──────────────────────────────────────────────────────────────
// `api.presets` is callable (the dynamic `:id` segment) and also carries the
// collection routes, so the double is a function with properties attached.
const detailGet = mock(async () => ({
  data: { preset: { id: "p1", graph: { nodes: {}, edges: [] } } },
  error: null,
}));
const detailPut = mock(async () => ({ data: { preset: { id: "p1" } }, error: null }));
const detailDelete = mock(async () => ({ data: { success: true }, error: null }));
const defaultPost = mock(async () => ({ data: { preset: { id: "p1" } }, error: null }));
const listGet = mock(async () => ({ data: { presets: [] }, error: null }));
const createPost = mock(async () => ({ data: { preset: { id: "p1" } }, error: null }));
const byId = mock((_opts: { id: string }) => ({
  get: detailGet,
  put: detailPut,
  delete: detailDelete,
  default: { post: defaultPost },
}));
const presets = Object.assign(byId, {
  get: listGet,
  post: createPost,
  tools: { get: mock(async () => ({ data: { tools: [] }, error: null })) },
});
void mock.module("@/lib/eden", () => ({ api: { presets } }));
void mock.module("@/lib/auth-headers", () => ({
  authHeaders: () => ({ Authorization: "Bearer test-session" }),
  localeHeaders: () => ({ "Accept-Language": "en" }),
}));

const { asPresetDetail, createPreset, deletePreset, setDefaultPreset } = await import("./presets");

const AUTH = { Authorization: "Bearer test-session", "Accept-Language": "en" };

beforeEach(() => {
  detailGet.mockClear();
  detailPut.mockClear();
  detailDelete.mockClear();
  defaultPost.mockClear();
  listGet.mockClear();
  createPost.mockClear();
  byId.mockClear();
});

const detail = (graph: Record<string, unknown>) => asPresetDetail({ id: "p1", name: "P", graph });

describe("asPresetDetail", () => {
  it("takes the node id from its key, which is what the backend stores", () => {
    const parsed = detail({
      nodes: { root: { name: "Root", is_root: true, is_branch: false } },
      edges: [],
    });
    expect(parsed.graph.nodes.root).toEqual({
      id: "root",
      name: "Root",
      description: null,
      instruction: null,
      is_branch: false,
      is_root: true,
    });
  });

  it("overrides an id that disagrees with the key", () => {
    // The backend refuses this on write, so trusting the body here would render a
    // graph the editor can never save.
    const parsed = detail({
      nodes: { root: { id: "stale", name: "Root", is_root: true, is_branch: false } },
      edges: [],
    });
    expect(parsed.graph.nodes.root?.id).toBe("root");
  });

  it("keeps every node, so an edge never points at one that vanished", () => {
    const parsed = detail({
      nodes: {
        root: { name: "Root", is_root: true, is_branch: true },
        answer: { name: "Answer", is_root: false, is_branch: false },
      },
      edges: [["root", "answer"]],
    });
    expect(Object.keys(parsed.graph.nodes).sort()).toEqual(["answer", "root"]);
    for (const [from, to] of parsed.graph.edges) {
      expect(parsed.graph.nodes[from]).toBeDefined();
      expect(parsed.graph.nodes[to]).toBeDefined();
    }
  });

  it("drops a node that is not an object, and any edge left dangling", () => {
    // The one case where dropping is right: there is nothing to name.
    const parsed = detail({
      nodes: { root: { name: "Root", is_root: true, is_branch: true }, junk: "not a node" },
      edges: [["root", "junk"]],
    });
    expect(Object.keys(parsed.graph.nodes)).toEqual(["root"]);
    expect(parsed.graph.edges).toEqual([]);
  });

  it("reads a missing or misspelled field as its default", () => {
    const parsed = detail({
      nodes: { root: { name: 7, description: 3, is_root: "yes" } },
      edges: [],
    });
    expect(parsed.graph.nodes.root).toEqual({
      id: "root",
      name: "",
      description: null,
      instruction: null,
      is_branch: false,
      is_root: false,
    });
  });
});

/**
 * An OWNER reaches another tenant by naming it; everyone else stays in their
 * own. The client threads that name as `?tenant_id=` on delete/set-default and
 * as `tenant_id` in the create body — and sends neither when no tenant is named,
 * so the member/admin path is byte-for-byte what it was before targeting existed.
 */
describe("preset targeting", () => {
  const draft = { name: "P", nodes: {}, edges: [] as [string, string][] };

  it("delete sends ?tenant_id= when a tenant is named", async () => {
    await deletePreset("p1", "tenant-b");
    expect(byId).toHaveBeenCalledWith({ id: "p1" });
    expect(detailDelete).toHaveBeenCalledWith(undefined, {
      headers: AUTH,
      query: { tenant_id: "tenant-b" },
    });
  });

  it("delete sends no query when no tenant is named", async () => {
    await deletePreset("p1");
    expect(detailDelete).toHaveBeenCalledWith(undefined, { headers: AUTH });
  });

  it("set-default sends ?tenant_id= when a tenant is named", async () => {
    await setDefaultPreset("p1", "tenant-b");
    expect(defaultPost).toHaveBeenCalledWith(
      {},
      { headers: AUTH, query: { tenant_id: "tenant-b" } },
    );
  });

  it("set-default sends no query when no tenant is named", async () => {
    await setDefaultPreset("p1");
    expect(defaultPost).toHaveBeenCalledWith({}, { headers: AUTH });
  });

  it("create carries tenant_id in the body when a tenant is named", async () => {
    await createPreset({ ...draft, tenant_id: "tenant-b" });
    expect(createPost).toHaveBeenCalledWith({ ...draft, tenant_id: "tenant-b" }, { headers: AUTH });
  });

  it("create carries no tenant_id when none is named", async () => {
    await createPreset(draft);
    expect(createPost).toHaveBeenCalledWith(draft, { headers: AUTH });
  });
});
