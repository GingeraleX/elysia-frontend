"use client";

import { Fragment, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { PanelIcon } from "@/components/ui/panel";
import { StatusDot } from "@/components/ui/status";
import { useLocalization } from "@/contexts/localization-context";
import { cn } from "@/lib/utils";
import type { ConfigSectionId } from "./sections-meta";

/**
 * One chip of the rail. `issues` is undefined for a panel with nothing to
 * validate, which is a different statement from zero: a dot there would read as
 * "not configured" rather than "nothing to check".
 */
export interface RailSection {
  id: ConfigSectionId;
  label: string;
  icon: ReactNode;
  iconClassName: string;
  issues?: number;
  /** The panel saves its own record, so the rail rules it off from the stack. */
  savesSeparately?: boolean;
}

interface ConfigSectionRailProps {
  sections: readonly RailSection[];
  activeId: ConfigSectionId;
  onJump: (id: ConfigSectionId) => void;
}

/**
 * ConfigSectionRail — the panels of the stack, named and reachable.
 *
 * The configuration editor is one long scroll, and the question an owner opens
 * it with is "which part of this still needs me?". The rail answers it without
 * scrolling: every panel is a chip carrying the same icon tile as the panel
 * itself, and the count of things that panel is still missing. Clicking a chip
 * scrolls that panel to the top; scrolling moves the highlight.
 *
 * The panels that save their own record sit behind a rule, because a chip that
 * looked like the others would promise the Save at the top covers them too.
 *
 * It is pinned above the scroll container rather than sticky inside it, so it
 * can never cover the panel it is pointing at.
 */
export default function ConfigSectionRail({
  sections,
  activeId,
  onJump,
}: ConfigSectionRailProps) {
  const { t } = useLocalization();
  const reduceMotion = useReducedMotion();
  const boundary = sections.findIndex((section) => section.savesSeparately);

  return (
    <nav
      aria-label={t("settings.rail.label")}
      className="flex w-full shrink-0 items-center gap-3 border-b border-border/50 pb-3"
    >
      <span className="eyebrow hidden shrink-0 md:block">{t("settings.rail.eyebrow")}</span>
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-1">
        {sections.map(({ id, label, icon, iconClassName, issues }, index) => {
          const active = id === activeId;
          const status =
            issues === undefined
              ? undefined
              : issues === 0
                ? t("settings.rail.complete")
                : t(issues === 1 ? "settings.rail.issue" : "settings.rail.issues", {
                    count: issues,
                  });

          return (
            <Fragment key={id}>
              {index === boundary && boundary > 0 && (
                <span
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={t("settings.rail.separate")}
                  className="mx-1 h-6 w-px shrink-0 bg-border"
                />
              )}
              <Button
                variant="ghost"
                onClick={() => onJump(id)}
                aria-current={active ? "location" : undefined}
                className={cn(
                  "relative h-auto shrink-0 gap-2 rounded-full border px-3 py-1.5 text-sm",
                  active
                    ? "border-transparent bg-transparent text-primary"
                    : "border-border/50 bg-background_alt/40 text-secondary hover:text-primary",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="config-rail-current"
                    aria-hidden
                    className="absolute inset-0 rounded-full border border-accent/40 bg-accent/10"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34 }
                    }
                  />
                )}
                <span className="relative flex items-center gap-2">
                  <PanelIcon className={cn("h-7 w-7", iconClassName)}>{icon}</PanelIcon>
                  <span>{label}</span>
                  {status !== undefined && (
                    <span className="flex shrink-0 items-center gap-1">
                      <StatusDot state={issues ? "warning" : "ready"} label={status} />
                      {!!issues && (
                        <span aria-hidden className="text-xs text-warning">
                          {issues}
                        </span>
                      )}
                    </span>
                  )}
                </span>
              </Button>
            </Fragment>
          );
        })}
      </div>
    </nav>
  );
}