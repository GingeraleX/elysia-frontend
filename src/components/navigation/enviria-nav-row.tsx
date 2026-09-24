"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";

type EnviriaNavRowProps = {
  title: string;
  /** Omitted by conversation entries: those rows render title-only. */
  icon?: React.ReactNode;
  active: boolean;
  onClick: () => void;
  warning?: boolean;
  loading?: boolean;
  disabled?: boolean;
};

/** The one row style every section of the Enviria sidebar renders through, so
 * the workspace rows and the sub-menus cannot drift apart. The menu-button
 * data attributes keep a sibling SidebarMenuAction aligned and lit as it is
 * beside a SidebarMenuButton. */
const EnviriaNavRow: React.FC<EnviriaNavRowProps> = ({
  title,
  icon,
  active,
  onClick,
  warning,
  loading,
  disabled,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-current={active ? "page" : undefined}
    data-sidebar="menu-button"
    data-size="default"
    data-active={active}
    className={`peer/menu-button group/nav relative flex w-full items-center gap-3 rounded-lg px-2 py-2 text-[0.9286rem] tracking-tight outline-none transition-all duration-200 group-has-[[data-sidebar=menu-action]]/menu-item:pr-8 disabled:pointer-events-none disabled:opacity-50
      ${
        active
          ? "bg-foreground_alt/70 text-primary"
          : "text-secondary hover:bg-foreground_alt/40 hover:text-primary"
      }
      focus-visible:ring-2 focus-visible:ring-accent/50`}
  >
    {/* Glow trace bar (active) */}
    <span
      aria-hidden
      className={`absolute left-[-4px] top-1/2 h-6 -translate-y-1/2 rounded-full transition-all duration-500 ease-out ${
        active
          ? "w-[3px] opacity-100 shadow-[0_0_12px_2px_hsl(var(--accent)/0.7)]"
          : "w-0 opacity-0"
      }`}
      style={{
        background: active ? "var(--grad-enviria)" : undefined,
      }}
    />

    {/* Icon tile — original fixed pixel size (26px tile / 14px glyph): row icons
        deliberately do not ride the base-font slider; the font-linked growth
        lives in the header's brand mark and mode toggle. Absent entirely on
        title-only rows, so their label meets the overline column instead of
        leaving an empty tile-shaped hole. */}
    {(icon !== undefined || warning) && (
      <span
        className={`relative grid h-[26px] w-[26px] shrink-0 place-items-center rounded-md transition-all duration-200 ${
          active ? "text-accent" : "text-secondary group-hover/nav:text-primary"
        }`}
        style={{
          background: active ? "hsl(var(--accent) / 0.12)" : "transparent",
          boxShadow: active ? "inset 0 0 0 1px hsl(var(--accent) / 0.3)" : undefined,
        }}
      >
        {loading ? (
          <span className="animate-pulse opacity-60">{icon}</span>
        ) : warning ? (
          <AlertTriangle className="h-[14px] w-[14px] text-warning" strokeWidth={1.8} />
        ) : (
          icon
        )}
      </span>
    )}

    <span className="truncate text-left">{title}</span>
  </button>
);

export default EnviriaNavRow;
