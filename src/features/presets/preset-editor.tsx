"use client";

/**
 * PresetEditor — the authoring surface for a tenant's decision graphs.
 *
 * The backend is the enforcement point (it re-validates the graph and re-checks
 * the caller's role on every write); this component is the part that makes the
 * work possible: a node list, an edge list, one root, and 20 steps of undo.
 *
 * Two behaviours worth knowing:
 *   - validation comes back as machine codes, so the editor can group them into
 *     the five families a human can act on instead of printing twelve codes;
 *   - leaving with unsaved changes asks first, both on preset switch and on
 *     unload, because a graph is slow to rebuild by hand.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import {
  CANONICAL_PRESET_ID,
  createPreset,
  deletePreset,
  getPreset,
  listPresets,
  setDefaultPreset,
  updatePreset,
  type PresetIssue,
  type PresetNode,
  type PresetSummary,
} from "@/lib/api/presets";
import { useLocalization } from "@/contexts/localization-context";
import { entry } from "@/lib/narrow";
import { usePresetDraft } from "./use-preset-draft";

const slug = (raw: string): string =>
  raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);

const PresetEditor: React.FC = () => {
  const { t } = useLocalization();
  const draft = usePresetDraft();
  const { present, commit, undo, redo, dirty, load, markSaved, reset, canUndo, canRedo } = draft;

  const [presets, setPresets] = useState<PresetSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newNodeName, setNewNodeName] = useState("");
  const [edgeFrom, setEdgeFrom] = useState("");
  const [edgeTo, setEdgeTo] = useState("");
  const [issues, setIssues] = useState<PresetIssue[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const result = await listPresets();
    setPresets(result.presets);
    return result.presets;
  }, []);

  useEffect(() => {
    refresh().catch(() => setPresets([]));
  }, [refresh]);

  // Unload guard: a rebuilt graph is expensive, so leaving asks first.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z, matching every other editor on the desktop.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z") return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const confirmDiscard = useCallback(() => {
    if (!dirty) return true;
    return window.confirm(t("presets.discard") || "Discard unsaved changes?");
  }, [dirty, t]);

  const openPreset = useCallback(
    async (presetId: string) => {
      if (!confirmDiscard()) return;
      setBusy(true);
      setMessage("");
      setIssues([]);
      const { preset, error } = await getPreset(presetId);
      setBusy(false);
      if (!preset) {
        setMessage(error);
        return;
      }
      setSelectedId(preset.id);
      load({ name: preset.name, nodes: preset.graph.nodes, edges: preset.graph.edges });
    },
    [confirmDiscard, load],
  );

  const startNew = useCallback(async () => {
    if (!confirmDiscard()) return;
    // Seeded from the canonical graph: a tenant that wants one branch fewer
    // should delete a node, not rebuild six.
    const { preset } = await getPreset(CANONICAL_PRESET_ID);
    if (!preset) return;
    setSelectedId(null);
    setIssues([]);
    setMessage("");
    load({ name: "", nodes: preset.graph.nodes, edges: preset.graph.edges });
  }, [confirmDiscard, load]);

  const save = useCallback(async () => {
    if (!present) return;
    setBusy(true);
    setIssues([]);
    setMessage("");
    const body = { name: present.name.trim(), nodes: present.nodes, edges: present.edges };
    if (!body.name) {
      setBusy(false);
      setMessage(t("presets.nameRequired") || "A preset name is required");
      return;
    }
    const result = selectedId ? await updatePreset(selectedId, body) : await createPreset(body);
    setBusy(false);
    if (result.issues.length > 0 || result.error) {
      setIssues(result.issues);
      setMessage(result.message || result.error);
      return;
    }
    const savedId = (result.preset as { id?: string } | null)?.id ?? selectedId;
    if (savedId) setSelectedId(savedId);
    markSaved();
    setMessage(t("general.save") || "Saved");
    await refresh();
  }, [present, selectedId, markSaved, refresh, t]);

  const remove = useCallback(async () => {
    if (!selectedId) return;
    if (!window.confirm(t("general.delete") || "Delete")) return;
    setBusy(true);
    const result = await deletePreset(selectedId);
    setBusy(false);
    if (result.error) {
      setMessage(result.message || result.error);
      return;
    }
    setSelectedId(null);
    reset();
    await refresh();
  }, [selectedId, reset, refresh, t]);

  const makeDefault = useCallback(async () => {
    if (!selectedId) return;
    setBusy(true);
    const result = await setDefaultPreset(selectedId);
    setBusy(false);
    if (result.error) setMessage(result.message || result.error);
    await refresh();
  }, [selectedId, refresh]);

  const addNode = useCallback(() => {
    const id = slug(newNodeName);
    if (!id) return;
    commit((current) => {
      if (current.nodes[id]) return current;
      const node: PresetNode = {
        id,
        name: newNodeName.trim(),
        description: null,
        instruction: null,
        is_branch: false,
        is_root: false,
      };
      return { ...current, nodes: { ...current.nodes, [id]: node } };
    });
    setNewNodeName("");
  }, [commit, newNodeName]);

  const patchNode = useCallback(
    (id: string, patch: Partial<PresetNode>) => {
      commit((current) => {
        const node = current.nodes[id];
        if (!node) return current;
        const nodes = { ...current.nodes };
        if (patch.is_root === true) {
          // Exactly one root: promoting a node demotes the previous one.
          for (const [key, candidate] of Object.entries(nodes)) {
            if (candidate.is_root) nodes[key] = { ...candidate, is_root: false };
          }
        }
        nodes[id] = { ...node, ...patch };
        return { ...current, nodes };
      });
    },
    [commit],
  );

  const removeNode = useCallback(
    (id: string) => {
      commit((current) => {
        const nodes = { ...current.nodes };
        delete nodes[id];
        return {
          ...current,
          nodes,
          edges: current.edges.filter(([from, to]) => from !== id && to !== id),
        };
      });
    },
    [commit],
  );

  const addEdge = useCallback(() => {
    if (!edgeFrom || !edgeTo || edgeFrom === edgeTo) return;
    commit((current) => {
      if (current.edges.some(([f, to]) => f === edgeFrom && to === edgeTo)) return current;
      return { ...current, edges: [...current.edges, [edgeFrom, edgeTo] as [string, string]] };
    });
    setEdgeTo("");
  }, [commit, edgeFrom, edgeTo]);

  const removeEdge = useCallback(
    (index: number) => {
      commit((current) => ({
        ...current,
        edges: current.edges.filter((_, i) => i !== index),
      }));
    },
    [commit],
  );

  const nodeIds = useMemo(() => Object.keys(present?.nodes ?? {}).sort(), [present]);
  const editable = Boolean(present);
  const isAuthored = Boolean(selectedId);

  return (
    <div className="rounded-xl border border-border bg-background_alt/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-primary">
            {t("presets.title") || "Decision presets"}
          </h3>
          <p className="mt-1 text-xs text-secondary">
            {t("presets.subtitle") || "Which tree this tenant asks through."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title={t("presets.undo") || "Undo"}
            className="grid h-8 w-8 place-items-center rounded-lg text-secondary transition-colors hover:bg-foreground_alt/40 hover:text-primary disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title={t("presets.redo") || "Redo"}
            className="grid h-8 w-8 place-items-center rounded-lg text-secondary transition-colors hover:bg-foreground_alt/40 hover:text-primary disabled:opacity-30"
          >
            <Redo2 className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={startNew}
            className="flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] text-secondary transition-colors hover:bg-foreground_alt/40 hover:text-primary"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            {t("presets.new") || "New preset"}
          </button>
        </div>
      </div>

      {/* Preset list */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => void openPreset(preset.id)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
              preset.id === selectedId
                ? "border-accent/40 bg-accent/10 text-primary"
                : "border-border/60 text-secondary hover:border-border hover:text-primary"
            }`}
          >
            {preset.name}
            {preset.is_default ? ` · ${t("presets.defaultBadge") || "default"}` : ""}
          </button>
        ))}
        {presets.length === 0 && (
          <p className="text-[11px] text-secondary">
            {t("presets.empty") || "No presets yet — the canonical one always applies."}
          </p>
        )}
      </div>

      {dirty && (
        <p className="mt-2 text-[11px] text-amber-500">
          {t("presets.unsaved") || "Unsaved changes"}
        </p>
      )}

      {message && <p className="mt-2 text-[11px] text-secondary">{message}</p>}

      {issues.length > 0 && (
        <div className="mt-2 rounded-lg border border-error/30 bg-error/5 p-2">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-error">
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />
            {t("presets.invalid") || "The graph is invalid"}
          </p>
          <ul className="mt-1 space-y-0.5">
            {issues.slice(0, 5).map((issue, index) => (
              <li
                key={`${issue.code}-${index}`}
                className="font-mono-soft text-[10px] text-secondary/80"
              >
                {issue.code} · {issue.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      {editable && present && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {/* Name + actions */}
          <div className="lg:col-span-2 flex flex-wrap items-center gap-2">
            <input
              value={present.name}
              onChange={(event) => {
                const value = event.target.value;
                commit((c) => ({ ...c, name: value }));
              }}
              placeholder={t("presets.namePlaceholder") || "Preset name"}
              className="h-8 min-w-[180px] flex-1 rounded-lg border border-border/60 bg-background px-2 text-[12px] text-primary outline-none focus:border-accent/50"
            />
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy}
              className="h-8 rounded-lg bg-accent/15 px-3 text-[11px] font-medium text-accent transition-colors hover:bg-accent/25 disabled:opacity-40"
            >
              {t("general.save") || "Save"}
            </button>
            {isAuthored && (
              <>
                <button
                  type="button"
                  onClick={() => void makeDefault()}
                  disabled={busy}
                  className="h-8 rounded-lg border border-border/60 px-3 text-[11px] text-secondary transition-colors hover:text-primary disabled:opacity-40"
                >
                  {t("presets.setDefault") || "Make default"}
                </button>
                <button
                  type="button"
                  onClick={() => void remove()}
                  disabled={busy}
                  className="grid h-8 w-8 place-items-center rounded-lg text-secondary transition-colors hover:bg-error/10 hover:text-error disabled:opacity-40"
                  title={t("general.delete") || "Delete"}
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                </button>
              </>
            )}
          </div>

          {/* Nodes */}
          <div>
            <p className="text-[11px] uppercase tracking-wide text-secondary/70">
              {t("presets.nodes") || "Nodes"}
            </p>
            <ul className="mt-1.5 space-y-1">
              {nodeIds.map((id) => {
                const node = entry(present.nodes, id, "preset node");
                return (
                  <li
                    key={id}
                    className="flex items-center gap-1.5 rounded-lg border border-border/50 px-2 py-1"
                  >
                    <input
                      value={node.name}
                      onChange={(event) => {
                        const value = event.target.value;
                        patchNode(id, { name: value });
                      }}
                      className="min-w-0 flex-1 bg-transparent text-[12px] text-primary outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => patchNode(id, { is_root: true })}
                      className={`rounded px-1.5 text-[10px] ${
                        node.is_root
                          ? "bg-accent/20 text-accent"
                          : "text-secondary/70 hover:text-primary"
                      }`}
                      title={t("presets.root") || "Root"}
                    >
                      {t("presets.root") || "Root"}
                    </button>
                    <button
                      type="button"
                      onClick={() => patchNode(id, { is_branch: !node.is_branch })}
                      className={`rounded px-1.5 text-[10px] ${
                        node.is_branch
                          ? "bg-foreground_alt/60 text-primary"
                          : "text-secondary/70 hover:text-primary"
                      }`}
                      title={
                        node.is_branch
                          ? t("presets.branch") || "Branch"
                          : t("presets.answer") || "Answer"
                      }
                    >
                      {node.is_branch
                        ? t("presets.branch") || "Branch"
                        : t("presets.answer") || "Answer"}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeNode(id)}
                      className="grid h-5 w-5 place-items-center rounded text-secondary/60 hover:bg-error/10 hover:text-error"
                      title={t("general.delete") || "Delete"}
                    >
                      <Trash2 className="h-3 w-3" strokeWidth={1.8} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex items-center gap-1.5">
              <input
                value={newNodeName}
                onChange={(event) => setNewNodeName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") addNode();
                }}
                placeholder={t("presets.addNode") || "Add node"}
                className="h-8 min-w-0 flex-1 rounded-lg border border-border/60 bg-background px-2 text-[12px] text-primary outline-none focus:border-accent/50"
              />
              <button
                type="button"
                onClick={addNode}
                className="grid h-8 w-8 place-items-center rounded-lg text-secondary hover:bg-foreground_alt/40 hover:text-primary"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Edges */}
          <div>
            <p className="text-[11px] uppercase tracking-wide text-secondary/70">
              {t("presets.edges") || "Edges"}
            </p>
            <ul className="mt-1.5 space-y-1">
              {present.edges.map(([from, to], index) => (
                <li
                  key={`${from}-${to}-${index}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/50 px-2 py-1"
                >
                  <span className="truncate font-mono-soft text-[11px] text-secondary">
                    {from} → {to}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeEdge(index)}
                    className="grid h-5 w-5 place-items-center rounded text-secondary/60 hover:bg-error/10 hover:text-error"
                    title={t("general.delete") || "Delete"}
                  >
                    <Trash2 className="h-3 w-3" strokeWidth={1.8} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-center gap-1.5">
              <select
                value={edgeFrom}
                onChange={(event) => setEdgeFrom(event.target.value)}
                className="h-8 min-w-0 flex-1 rounded-lg border border-border/60 bg-background px-1 text-[11px] text-primary outline-none"
              >
                <option value="">—</option>
                {nodeIds.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
              <span className="text-secondary">→</span>
              <select
                value={edgeTo}
                onChange={(event) => setEdgeTo(event.target.value)}
                className="h-8 min-w-0 flex-1 rounded-lg border border-border/60 bg-background px-1 text-[11px] text-primary outline-none"
              >
                <option value="">—</option>
                {nodeIds.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addEdge}
                className="grid h-8 w-8 place-items-center rounded-lg text-secondary hover:bg-foreground_alt/40 hover:text-primary"
                title={t("presets.addEdge") || "Add edge"}
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PresetEditor;
