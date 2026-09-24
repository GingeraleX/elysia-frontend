"use client";

/**
 * PresetEditor — the authoring surface for a tenant's decision graphs.
 *
 * The backend is the enforcement point (it re-validates the graph and re-checks
 * the caller's role on every write); this component is the part that makes the
 * work possible: a canvas, a node list, one root, and 20 steps of undo.
 *
 * The two surfaces edit one model. The canvas is the fast way to shape a
 * graph — a card dragged onto a card is an edge — and the list is the
 * accessible one, every control on it a form control. Both hand the change
 * back as a draft, and the draft is committed to the one history they share,
 * so an edge drawn on the canvas is undone by the same Ctrl+Z that undoes a
 * name typed in the list.
 *
 * Two behaviours worth knowing:
 *   - validation comes back as machine codes, so the editor can group them into
 *     the five families a human can act on instead of printing twelve codes;
 *   - leaving with unsaved changes asks first, both on preset switch and on
 *     unload, because a graph is slow to rebuild by hand.
 */

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import {
  CANONICAL_PRESET_ID,
  createPreset,
  deletePreset,
  getPreset,
  listPresets,
  setDefaultPreset,
  updatePreset,
  type PresetDraft,
  type PresetIssue,
  type PresetSummary,
} from "@/lib/api/presets";
import { useLocalization } from "@/contexts/localization-context";
import { usePresetDraft } from "./use-preset-draft";
import { applyEdit } from "./preset-operations";
import PresetCanvas from "./preset-canvas";
import PresetList from "./preset-list";

/** The two surfaces of the editor. */
type PresetView = "canvas" | "list";

const PresetEditor: React.FC<{ tenantId?: string }> = ({ tenantId }) => {
  const { t } = useLocalization();
  const draft = usePresetDraft();
  const { present, commit, undo, redo, dirty, load, markSaved, reset, canUndo, canRedo } = draft;

  const [presets, setPresets] = useState<PresetSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<PresetView>("canvas");
  const [issues, setIssues] = useState<PresetIssue[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const result = await listPresets(tenantId);
    setPresets(result.presets);
    return result.presets;
  }, [tenantId]);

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
      const { preset, error } = await getPreset(presetId, tenantId);
      setBusy(false);
      if (!preset) {
        setMessage(error);
        return;
      }
      setSelectedId(preset.id);
      load({ name: preset.name, nodes: preset.graph.nodes, edges: preset.graph.edges });
    },
    [confirmDiscard, load, tenantId],
  );

  const startNew = useCallback(async () => {
    if (!confirmDiscard()) return;
    // Seeded from the canonical graph: a tenant that wants one branch fewer
    // should delete a node, not rebuild six.
    const { preset } = await getPreset(CANONICAL_PRESET_ID, tenantId);
    if (!preset) return;
    setSelectedId(null);
    setIssues([]);
    setMessage("");
    load({ name: "", nodes: preset.graph.nodes, edges: preset.graph.edges });
  }, [confirmDiscard, load, tenantId]);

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
    const target = tenantId ? { tenant_id: tenantId } : {};
    const result = selectedId
      ? await updatePreset(selectedId, { ...body, ...target })
      : await createPreset({ ...body, ...target });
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
  }, [present, selectedId, markSaved, refresh, t, tenantId]);

  const remove = useCallback(async () => {
    if (!selectedId) return;
    if (!window.confirm(t("general.delete") || "Delete")) return;
    setBusy(true);
    const result = await deletePreset(selectedId, tenantId);
    setBusy(false);
    if (result.error) {
      setMessage(result.message || result.error);
      return;
    }
    setSelectedId(null);
    reset();
    await refresh();
  }, [selectedId, reset, refresh, t, tenantId]);

  const makeDefault = useCallback(async () => {
    if (!selectedId) return;
    setBusy(true);
    const result = await setDefaultPreset(selectedId, tenantId);
    setBusy(false);
    if (result.error) setMessage(result.message || result.error);
    await refresh();
  }, [selectedId, refresh, tenantId]);

  // Whatever a surface hands back is a draft, and the draft is committed to
  // the one history both surfaces share. A change the graph refuses comes back
  // as the draft it came from, and the history records nothing for it.
  const applyChange = useCallback(
    (next: PresetDraft) => {
      commit(() => next);
    },
    [commit],
  );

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
        <div className="mt-4">
          {/* Name + actions */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={present.name}
              onChange={(event) => {
                const value = event.target.value;
                applyChange(applyEdit(present, { kind: "renamePreset", name: value }));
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

          {/* The two surfaces */}
          <div className="mt-3 flex items-center gap-1.5">
            <button
              type="button"
              aria-pressed={view === "canvas"}
              onClick={() => setView("canvas")}
              className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
                view === "canvas"
                  ? "border-accent/40 bg-accent/10 text-primary"
                  : "border-border/60 text-secondary hover:border-border hover:text-primary"
              }`}
            >
              {t("presets.canvas") || "Canvas"}
            </button>
            <button
              type="button"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
              className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
                view === "list"
                  ? "border-accent/40 bg-accent/10 text-primary"
                  : "border-border/60 text-secondary hover:border-border hover:text-primary"
              }`}
            >
              {t("presets.list") || "List"}
            </button>
          </div>

          {/* One model, two surfaces: both are handed the draft the editor
              holds, and both hand back a draft the editor commits. */}
          <div className="mt-3">
            {view === "canvas" ? (
              <PresetCanvas draft={present} onChange={applyChange} />
            ) : (
              <PresetList draft={present} onChange={applyChange} />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PresetEditor;
