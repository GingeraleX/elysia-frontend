"use client";

import type { ReactNode } from "react";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { ArrowUpRight, Brain, Cpu, Database, Lock, Plug, Shield } from "lucide-react";

/* ────────────────────────────────────────────────────────────
   BENTO — asymmetric platform grid
   ──────────────────────────────────────────────────────────── */

export function Bento() {
  const { t } = useLocalization();

  // z-50: DEFINITIVELY above the static blob stage (z-20) — at every scroll
  // position, in every beat, the entity slides UNDER these cards instead of
  // half-covering them.
  return (
    <section
      id="platform"
      data-blob-anchor="platform"
      className="relative z-50 px-6 lg:px-12 py-24"
    >
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-12 flex flex-col items-start gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <span className="eyebrow">— {t("landing.platformLabel")}</span>
            <h2 className="font-display-italic text-5xl md:text-6xl tracking-tight text-primary">
              {t("landing.platformTitle")}
            </h2>
          </div>
          <p className="max-w-md text-secondary text-sm leading-relaxed">
            {t("landing.platformDesc")}
          </p>
        </div>

        <div className="grid grid-cols-12 grid-rows-[auto] gap-3">
          <BentoTile
            className="col-span-12 lg:col-span-7 lg:row-span-2 min-h-[360px]"
            num="01"
            icon={<Lock className="h-5 w-5" />}
            title={t("landing.bento01Title")}
            body={t("landing.bento01Desc")}
            featured
            stat={t("landing.bento01Stat")}
            statLabel={t("landing.bento01StatLabel")}
            badge1={t("landing.bento01Badge1")}
            badge2={t("landing.bento01Badge2")}
          />
          <BentoTile
            className="col-span-12 md:col-span-6 lg:col-span-5"
            num="02"
            icon={<Brain className="h-5 w-5" />}
            title={t("landing.bento02Title")}
            body={t("landing.bento02Desc")}
          />
          <BentoTile
            className="col-span-12 md:col-span-6 lg:col-span-5"
            num="03"
            icon={<Shield className="h-5 w-5" />}
            title={t("landing.bento03Title")}
            body={t("landing.bento03Desc")}
          />
          <BentoTile
            className="col-span-12 md:col-span-4"
            num="04"
            icon={<Cpu className="h-5 w-5" />}
            title={t("landing.bento04Title")}
            body={t("landing.bento04Desc")}
          />
          <BentoTile
            className="col-span-12 md:col-span-4"
            num="05"
            icon={<Database className="h-5 w-5" />}
            title={t("landing.bento05Title")}
            body={t("landing.bento05Desc")}
          />
          <BentoTile
            className="col-span-12 md:col-span-4"
            num="06"
            icon={<Plug className="h-5 w-5" />}
            title={t("landing.bento06Title")}
            body={t("landing.bento06Desc")}
          />
        </div>
      </div>
    </section>
  );
}

export function BentoTile({
  className = "",
  num,
  icon,
  title,
  body,
  featured = false,
  stat,
  statLabel,
  badge1,
  badge2,
}: {
  className?: string;
  num: string;
  icon: ReactNode;
  title: string;
  body: string;
  featured?: boolean;
  stat?: string;
  statLabel?: string;
  badge1?: string;
  badge2?: string;
}) {
  return (
    <article
      className={`group/tile surface-glass relative flex flex-col gap-4 overflow-hidden rounded-2xl p-7 transition-all duration-500 hover:border-accent/40 ${className}`}
    >
      {/* Hover enviria wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-500 group-hover/tile:opacity-100"
        style={{
          background:
            "linear-gradient(135deg, hsl(var(--accent) / 0.15), hsl(var(--highlight) / 0.10))",
        }}
      />

      <div className="relative flex items-center justify-between">
        <span className="font-mono-soft text-[10px] uppercase tracking-[0.24em] text-secondary/70">
          / {num}
        </span>
        <ArrowUpRight className="h-4 w-4 text-secondary/60 transition-all duration-300 group-hover/tile:-translate-y-0.5 group-hover/tile:translate-x-0.5 group-hover/tile:text-accent" />
      </div>

      <div
        className="relative grid h-10 w-10 place-items-center rounded-lg text-primary"
        style={{
          background: featured
            ? "linear-gradient(135deg, hsl(var(--accent) / 0.20), hsl(var(--highlight) / 0.15))"
            : "hsl(var(--accent) / 0.10)",
          boxShadow: "inset 0 0 0 1px hsl(var(--accent) / 0.25)",
        }}
      >
        <span className="text-accent">{icon}</span>
      </div>

      <h3
        className={`relative tracking-tight text-primary ${
          featured ? "font-display-italic text-4xl md:text-5xl" : "text-xl font-medium"
        }`}
      >
        {title}
      </h3>

      <p
        className={`relative text-secondary leading-relaxed ${
          featured ? "text-base max-w-md" : "text-sm"
        }`}
      >
        {body}
      </p>

      {featured && stat && (
        <div className="relative mt-auto flex items-end justify-between pt-6">
          <div className="flex items-baseline gap-3">
            <span className="font-display-italic text-enviria text-6xl leading-none">{stat}</span>
            <span className="text-xs uppercase tracking-[0.2em] text-secondary">{statLabel}</span>
          </div>
          <div className="flex flex-col items-end gap-1 font-mono-soft text-[10px] text-secondary/70">
            <span>{badge1}</span>
            <span>{badge2}</span>
          </div>
        </div>
      )}
    </article>
  );
}
