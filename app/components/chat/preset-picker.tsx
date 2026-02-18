"use client";

/**
 * PresetPicker — which decision-tree shape this conversation asks through.
 *
 * It only offers a choice when there is one: a tenant with nothing but the
 * canonical preset renders no control at all, which is the common case for a
 * fresh install. Everything it shows is what the backend was willing to list
 * for this caller, so a guest sees the tenant default and never a preset they
 * could not select anyway.
 *
 * A stored id that is no longer in that list (deleted, or belonging to another
 * tenant after a switch) is surfaced rather than silently swapped: the user
 * picked it, so they get to see it stop existing.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronUp, Workflow, AlertTriangle } from "lucide-react";
import { CANONICAL_PRESET_ID, listPresets, type PresetSummary } from "@/app/api/presets";
import { getSelectedPreset, setSelectedPreset } from "@/app/lib/preset-selection";
import { useLocalization } from "@/app/components/contexts/localization-context";

interface PresetPickerProps {
  conversationId?: string | null;
}

const PresetPicker: React.FC<PresetPickerProps> = ({ conversationId }) => {
  const { t } = useLocalization();
  const [presets, setPresets] = useState<PresetSummary[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelected(getSelectedPreset(conversationId));
  }, [conversationId]);

  useEffect(() => {
    let alive = true;
    listPresets()
      .then((result) => {
        if (alive) setPresets(result.presets);
      })
      .catch(() => {
        /* the picker simply stays hidden */
      });
    return () => {
      alive = false;
    };
  }, [conversationId]);

  // Outside click / Escape close the popover, so it never traps the composer.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = useCallback(
    (presetId: string) => {
      setSelectedPreset(conversationId, presetId);
      setSelected(presetId === CANONICAL_PRESET_ID ? null : presetId);
      setOpen(false);
    },
    [conversationId]
  );

  const activeSummary = useMemo(
    () => presets.find((preset) => preset.id === (selected ?? CANONICAL_PRESET_ID)) ?? presets[0],
    [presets, selected]
  );

  // A stored id that the backend did not return: deleted, or another tenant's.
  const vanished = Boolean(selected) && presets.length > 0 && !presets.some((p) => p.id === selected);

  if (presets.length <= 1) return null;

  const label = activeSummary?.name || t("chat.presetPicker") || "Preset";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={t("chat.presetPicker") || "Preset"}
        className={`flex h-8 max-w-[190px] items-center gap-1.5 rounded-lg px-2 text-[11px] font-mono-soft tracking-wide transition-colors ${
          open ? "bg-foreground_alt/60 text-primary" : "text-secondary/80 hover:bg-foreground_alt/40 hover:text-primary"
        }`}
      >
        {vanished ? (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" strokeWidth={1.8} />
        ) : (
          <Workflow className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
        )}
        <span className="truncate">{label}</span>
        <ChevronUp
          className={`h-3 w-3 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          strokeWidth={2}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t("chat.presetPicker") || "Preset"}
          className="absolute bottom-full left-0 z-30 mb-2 w-[250px] overflow-hidden rounded-xl border border-border/50 bg-background_alt/95 p-1 shadow-xl backdrop-blur-xl"
        >
          {presets.map((preset) => {
            const isActive = preset.id === (selected ?? activeSummary?.id);
            return (
              <li key={preset.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => choose(preset.id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${
                    isActive ? "bg-accent/10 text-primary" : "text-secondary hover:bg-foreground_alt/50 hover:text-primary"
                  }`}
                >
                  <span className="grid h-4 w-4 shrink-0 place-items-center">
                    {isActive && <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2.4} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px]">{preset.name}</span>
                    <span className="block text-[10px] text-secondary/70">
                      {(t("chat.presetNodes") || "{count} nodes").replace(
                        "{count}",
                        String(preset.node_count)
                      )}
                      {preset.is_default
                        ? ` · ${t("chat.presetDefault") || "default"}`
                        : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {vanished && (
            <li className="px-2 py-1.5 text-[10px] leading-snug text-amber-500">
              {t("chat.presetUnavailable") || "Preset unavailable — using the default."}
            </li>
          )}
        </ul>
      )}
    </div>
  );
};

export default PresetPicker;
