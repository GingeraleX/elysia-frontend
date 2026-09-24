"use client";

/**
 * preset-node.tsx — one card of the authoring canvas.
 *
 * A card is the view of one node of the model: the name the author gave it,
 * what it is (the root the walk starts at, a branch that asks the router, an
 * answer that ends the walk) and the two handles the edges are drawn from and
 * to.
 *
 * A card is a control as well as a picture. The name can be typed into, the
 * node can be made the root, it can be switched between asking and answering,
 * and it can be removed from it — every one of those is an edit of the model,
 * and every one of them is what the list does too. The canvas is not a surface
 * that only a pointer can use — the list beside it stays the accessible way,
 * and this is the second way rather than the only one.
 */

import React from "react";
import { Handle, Position } from "@xyflow/react";
import { ArrowLeftRight, Flag, Trash2 } from "lucide-react";

import { StatusPill } from "@/components/ui/status";
import { useLocalization } from "@/contexts/localization-context";
import type { PresetCanvasData } from "./preset-canvas-model";

export interface PresetNodeProps {
  /** The node the card stands for, and what the card may do to it. */
  data: PresetCanvasData;
}

const PresetNode: React.FC<PresetNodeProps> = ({ data }) => {
  const { t } = useLocalization();

  return (
    <div className="flex w-[220px] flex-col gap-1.5 rounded-lg border border-border bg-background px-2.5 py-2 shadow-sm">
      <Handle
        type="target"
        position={Position.Top}
        className="!h-1.5 !w-1.5 !border-border !bg-accent/60"
      />

      {/* `nodrag` keeps the typing out of the canvas's way: a card that moved
          every time a letter was typed would be a card nobody could name. */}
      <input
        className="nodrag w-full bg-transparent text-[12px] font-medium text-primary outline-none"
        value={data.name}
        aria-label={t("presets.nodeName")}
        onChange={(event) => data.onRename?.(event.target.value)}
      />

      <div className="flex items-center gap-1">
        {data.isRoot && <StatusPill label={t("presets.root")} tone="accent" />}
        <StatusPill label={data.isBranch ? t("presets.branch") : t("presets.answer")} />
        {/* The three things a card can do to the graph. `nodrag` keeps a press
            from becoming a drag: a card that moved every time a button was
            pressed would be a card nobody could press twice. */}
        <div className="ml-auto flex items-center gap-0.5">
          {!data.isRoot && (
            <button
              type="button"
              className="nodrag grid h-5 w-5 place-items-center rounded text-secondary/60 hover:bg-accent/10 hover:text-accent"
              title={t("presets.makeRoot")}
              aria-label={t("presets.makeRoot")}
              onClick={() => data.onPromote?.()}
            >
              <Flag className="h-3 w-3" strokeWidth={1.8} />
            </button>
          )}
          <button
            type="button"
            className="nodrag grid h-5 w-5 place-items-center rounded text-secondary/60 hover:bg-foreground_alt/60 hover:text-primary"
            title={t("presets.toggleRole")}
            aria-label={t("presets.toggleRole")}
            onClick={() => data.onToggle?.()}
          >
            <ArrowLeftRight className="h-3 w-3" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            className="nodrag grid h-5 w-5 place-items-center rounded text-secondary/60 hover:bg-error/10 hover:text-error"
            title={t("general.delete")}
            aria-label={t("general.delete")}
            onClick={() => data.onDelete?.()}
          >
            <Trash2 className="h-3 w-3" strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-1.5 !w-1.5 !border-border !bg-accent/60"
      />
    </div>
  );
};

export default PresetNode;
