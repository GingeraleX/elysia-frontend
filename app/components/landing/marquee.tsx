"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";

export function Marquee() {
  const { t } = useLocalization();

  // Try to read array from i18n; fall back to hardcoded Italian
  let items: string[];
  try {
    const raw = t("landing.marqueeItems");
    items = JSON.parse(raw) as string[];
  } catch {
    items = [
      "Local-first",
      "RBAC granulare",
      "Multi-tenant",
      "Open source core",
      "EU sovereignty",
      "On-prem · cloud privato · ibrido",
      "API REST estendibili",
      "Zero data egress",
      "Audit trail completo",
      "RAG agentico",
      "Self-hosted models",
    ];
  }
  const doubled = [...items, ...items];

  return (
    <div
      data-blob-anchor="marquee"
      className="relative z-30 overflow-hidden border-y border-border/30 bg-background/30 py-5"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-32 bg-gradient-to-r from-background to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-32 bg-gradient-to-l from-background to-transparent"
      />
      <div className="marquee">
        {doubled.map((it, i) => (
          <span
            key={i}
            className="flex shrink-0 items-center gap-3 pr-10 font-display-italic text-2xl text-primary/85"
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{
                background: "linear-gradient(135deg, hsl(var(--accent)), hsl(var(--highlight)))",
              }}
            />
            {it}
          </span>
        ))}
      </div>
    </div>
  );
}
