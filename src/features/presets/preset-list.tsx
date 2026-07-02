"use client";

/**
 * preset-list.tsx — the list surface of the preset editor.
 *
 * The canvas is the faster way to shape a graph, but every gesture on it is a
 * drag. The list is the other way: every control on it is a form control, so
 * the same graph can be shaped with a keyboard alone, and it is what the
 * tests read.
 *
 * The list changes the model through the shared reducer, exactly as the canvas
 * does. `listEdit` is the list's own vocabulary of edits — "join two nodes",
 * "unjoin the edge at this place" — and the canvas has its own. The two
 * vocabularies are different, and what comes out of them is the same draft.
 */

import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { useLocalization } from "@/contexts/localization-context";
import type { PresetDraft } from "@/lib/api/presets";
import { entry } from "@/lib/narrow";
import { applyEdit } from "./preset-operations";

/** What the reader did in the list. */
export type ListAction =
  /** Add a node under the slug of its name. */
  | { kind: "add"; name: string }
  /** Change the name a node is shown under. */
  | { kind: "rename"; id: string; name: string }
  /** Make a node the root; the previous root steps down. */
  | { kind: "promote"; id: string }
  /** Switch a node between a branch and an answer. */
  | { kind: "toggleBranch"; id: string }
  /** Remove a node and every edge that touched it. */
  | { kind: "remove"; id: string }
  /** Join two nodes. */
  | { kind: "join"; from: string; to: string }
  /** Cut the edge at an index. */
  | { kind: "unjoin"; index: number };

/**
 * What the list does to the model when the reader does something.
 *
 * The list's vocabulary is its own — "join", "unjoin", "promote" — and every
 * one of them is carried out by the shared reducer. The canvas has a
 * different vocabulary and lands in the same place.
 */
export function listEdit(draft: PresetDraft, action: ListAction): PresetDraft {
  switch (action.kind) {
    case "add":
      return applyEdit(draft, { kind: "addNode", name: action.name });
    case "rename":
      return applyEdit(draft, { kind: "renameNode", id: action.id, name: action.name });
    case "promote":
      return applyEdit(draft, { kind: "setRoot", id: action.id });
    case "toggleBranch":
      return applyEdit(draft, { kind: "toggleBranch", id: action.id });
    case "remove":
      return applyEdit(draft, { kind: "deleteNode", id: action.id });
    case "join":
      return applyEdit(draft, { kind: "connect", from: action.from, to: action.to });
    case "unjoin":
      return applyEdit(draft, { kind: "disconnect", index: action.index });
  }
}

export interface PresetListProps {
  /** The graph being edited. */
  draft: PresetDraft;
  /** Hand back the graph after a change. */
  onChange: (next: PresetDraft) => void;
}

const PresetList: React.FC<PresetListProps> = ({ draft, onChange }) => {
  const { t } = useLocalization();
  const [newNodeName, setNewNodeName] = useState("");
  const [edgeFrom, setEdgeFrom] = useState("");
  const [edgeTo, setEdgeTo] = useState("");

  const nodeIds = useMemo(() => Object.keys(draft.nodes).sort(), [draft]);

  // A change the graph refuses leaves the draft as it was — the same object —
  // so the text the reader typed stays in the box rather than vanishing.
  const addNode = () => {
    const next = listEdit(draft, { kind: "add", name: newNodeName });
    if (next === draft) return;
    onChange(next);
    setNewNodeName("");
  };

  const join = () => {
    const next = listEdit(draft, { kind: "join", from: edgeFrom, to: edgeTo });
    if (next === draft) return;
    onChange(next);
    setEdgeTo("");
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Nodes */}
      <div>
        <p className="text-[11px] uppercase tracking-wide text-secondary/70">
          {t("presets.nodes") || "Nodes"}
        </p>
        <ul className="mt-1.5 space-y-1">
          {nodeIds.map((id) => {
            const node = entry(draft.nodes, id, "preset node");
            return (
              <li
                key={id}
                className="flex items-center gap-1.5 rounded-lg border border-border/50 px-2 py-1"
              >
                <input
                  value={node.name}
                  onChange={(event) => {
                    const value = event.target.value;
                    onChange(listEdit(draft, { kind: "rename", id, name: value }));
                  }}
                  className="min-w-0 flex-1 bg-transparent text-[12px] text-primary outline-none"
                />
                <button
                  type="button"
                  onClick={() => onChange(listEdit(draft, { kind: "promote", id }))}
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
                  onClick={() => onChange(listEdit(draft, { kind: "toggleBranch", id }))}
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
                  onClick={() => onChange(listEdit(draft, { kind: "remove", id }))}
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
          {draft.edges.map(([from, to], index) => (
            <li
              key={`${from}-${to}-${index}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border/50 px-2 py-1"
            >
              <span className="truncate font-mono-soft text-[11px] text-secondary">
                {from} → {to}
              </span>
              <button
                type="button"
                onClick={() => onChange(listEdit(draft, { kind: "unjoin", index }))}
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
            onClick={join}
            className="grid h-8 w-8 place-items-center rounded-lg text-secondary hover:bg-foreground_alt/40 hover:text-primary"
            title={t("presets.addEdge") || "Add edge"}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default PresetList;
