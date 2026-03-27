"use client";

import type { ReactNode } from "react";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { Globe, Lock } from "lucide-react";

/** 11 · public against private — the one case that leaves the building, and
    exactly what it goes out for. Four published price lists come back in; the
    cost that answers the question never goes out. The COGS is drawn INSIDE our
    own bar, so the room to move is a shape rather than a claim. */
export function PublicPrivateSplit() {
  const { t, prefs } = useLocalization();
  // published list prices for the same specification, €/unit
  const published = [
    { name: "Aster", price: 1480 },
    { name: "Boreal", price: 1520 },
    { name: "Cobalt", price: 1390 },
    { name: "Dune", price: 1610 },
  ];
  const ours = { price: 1150, cogs: 940 };
  const max = 1610;

  const money = new Intl.NumberFormat(prefs.language, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });

  const Row = ({
    name,
    price,
    cogs,
    accent,
    delay,
  }: {
    name: string;
    price: number;
    cogs?: number;
    accent: boolean;
    delay: number;
  }) => (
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

  const Legend = ({ icon, label, accent }: { icon: ReactNode; label: string; accent: boolean }) => (
    <span
      className={`flex items-center gap-1.5 font-mono-soft text-[8px] uppercase tracking-[0.16em] ${
        accent ? "text-accent" : "text-secondary/45"
      }`}
    >
      {icon}
      {label}
    </span>
  );

  return (
    <div className="flex w-full flex-col gap-[5px] self-start pt-1">
      <Legend
        accent={false}
        icon={<Globe className="h-2.5 w-2.5" />}
        label={t("landing.oracle11Public")}
      />
      {published.map((r, i) => (
        <Row key={r.name} name={r.name} price={r.price} accent={false} delay={i * 0.09} />
      ))}
      <Legend accent icon={<Lock className="h-2.5 w-2.5" />} label={t("landing.oracle11Private")} />
      <Row name={t("landing.oracle11Us")} price={ours.price} cogs={ours.cogs} accent delay={0.4} />
    </div>
  );
}
