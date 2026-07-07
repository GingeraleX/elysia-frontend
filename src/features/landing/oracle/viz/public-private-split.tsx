"use client";

import type { ReactNode } from "react";
import { memo, useMemo } from "react";
import { useLocalization } from "@/contexts/localization-context";
import { Globe, Lock } from "lucide-react";
import { OUR_PRICE, PUBLISHED_PRICES } from "./datasets";

/** One price against the ceiling: the name, the bar, the figure. */
type RowProps = {
  name: string;
  price: number;
  /** the private cost, drawn INSIDE our own bar */
  cogs?: number;
  accent: boolean;
  /** seconds before this bar starts drawing */
  delay: number;
  /** the ceiling every bar is scaled against */
  max: number;
  money: Intl.NumberFormat;
};

/**
 * The row and the legend live at module scope, deliberately.
 *
 * They were once declared inside the component body, which meant every render
 * of the parent produced a BRAND NEW component type. React reconciles by type:
 * a different type at the same position is not an update, it is an unmount and
 * a fresh mount, so the whole plot's DOM was destroyed and rebuilt on every
 * render. The bars are CSS-animated, and a new node means a new animation —
 * they replayed their entire draw-in keyframe again and again.
 *
 * The parent re-renders on every typed character, because the answer's
 * typewriter lives in the same tree, so the bars flickered like a restarting
 * progress bar for as long as the text kept arriving. Declared out here, the
 * types keep their identity, the rows are updated in place, and the animation
 * runs exactly once.
 */
const Row = memo(function Row({ name, price, cogs, accent, delay, max, money }: RowProps) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={`w-[46px] shrink-0 truncate text-[9px] ${
          accent ? "font-medium text-primary" : "text-secondary/65"
        }`}
      >
        {name}
      </span>
      <div className="relative h-[5px] flex-1 rounded-full bg-background_alt/70">
        <span
          className="chart-bar absolute left-0 top-0 h-full rounded-full"
          style={{
            width: `${(price / max) * 100}%`,
            animationDelay: `${delay}s`,
            background: accent
              ? "linear-gradient(90deg, hsl(var(--accent) / 0.55), hsl(var(--highlight)))"
              : "linear-gradient(90deg, hsl(var(--secondary) / 0.35), hsl(var(--secondary) / 0.55))",
          }}
        />
        {/* the private cost, inside the price it has to live under */}
        {cogs !== undefined && (
          <span
            className="chart-bar absolute left-0 top-0 h-full rounded-full"
            style={{
              width: `${(cogs / max) * 100}%`,
              animationDelay: `${delay + 0.25}s`,
              background: "hsl(var(--error) / 0.75)",
            }}
          />
        )}
      </div>
      <span
        className={`w-[52px] shrink-0 truncate text-right font-mono-soft text-[9px] ${
          accent ? "font-medium text-accent" : "text-secondary/55"
        }`}
      >
        {money.format(price)}
      </span>
    </div>
  );
});

/** the header that says which side of the wall the rows below it are on */
function Legend({ icon, label, accent }: { icon: ReactNode; label: string; accent: boolean }) {
  return (
    <span
      className={`flex items-center gap-1.5 font-mono-soft text-[8px] uppercase tracking-[0.16em] ${
        accent ? "text-accent" : "text-secondary/45"
      }`}
    >
      {icon}
      {label}
    </span>
  );
}

/** 11 · public against private — the one case that leaves the building, and
    exactly what it goes out for. Four published price lists come back in; the
    cost that answers the question never goes out. The COGS is drawn INSIDE our
    own bar, so the room to move is a shape rather than a claim. */
export function PublicPrivateSplit() {
  const { t, prefs } = useLocalization();
  const max = Math.max(OUR_PRICE.price, ...PUBLISHED_PRICES.map((p) => p.price));

  const money = useMemo(
    () =>
      new Intl.NumberFormat(prefs.language, {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 0,
      }),
    [prefs.language],
  );

  return (
    <div className="flex w-full flex-col gap-[5px] self-start pt-1">
      <Legend
        accent={false}
        icon={<Globe className="h-2.5 w-2.5" />}
        label={t("landing.oracle11Public")}
      />
      {PUBLISHED_PRICES.map((r, i) => (
        <Row
          key={r.name}
          name={r.name}
          price={r.price}
          accent={false}
          delay={i * 0.09}
          max={max}
          money={money}
        />
      ))}
      <Legend accent icon={<Lock className="h-2.5 w-2.5" />} label={t("landing.oracle11Private")} />
      <Row
        name={t("landing.oracle11Us")}
        price={OUR_PRICE.price}
        cogs={OUR_PRICE.cogs}
        accent
        delay={0.4}
        max={max}
        money={money}
      />
    </div>
  );
}
