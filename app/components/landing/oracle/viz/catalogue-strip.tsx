"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { Package } from "lucide-react";
import { parseCatalogue } from "../copy";

/** 08 · product display — the catalogue cards, margin flagged where it bites. */
export function CatalogueStrip() {
  const { t, prefs } = useLocalization();
  const items = parseCatalogue(t("landing.oracle8Catalogue"), []);

  const money = new Intl.NumberFormat(prefs.language, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });

  return (
    <div className="grid w-full grid-cols-3 gap-1.5">
      {items.map((p, i) => (
        <div
          key={p.name}
          className="oracle-in flex min-w-0 flex-col gap-[3px] rounded-lg border border-secondary/10 bg-background_alt p-1.5"
          style={{ animationDelay: `${i * 0.09}s` }}
        >
          {/* the image slot ProductCard reserves — stood in for, no network here */}
          <div className="flex h-7 w-full items-center justify-center rounded-md bg-secondary/10">
            <Package className="h-3.5 w-3.5 text-secondary/45" />
          </div>
          <p className="truncate text-[8px] font-semibold leading-tight text-primary">{p.name}</p>
          <p className="truncate text-[7px] uppercase tracking-wide text-secondary/55">{p.brand}</p>
          <div className="mt-auto flex items-center justify-between gap-1">
            <span className="truncate text-[9px] font-bold text-primary">
              {money.format(p.price)}
            </span>
            <span className="flex shrink-0 text-[7px] leading-none">
              {Array.from({ length: 5 }, (_, s) => (
                <span
                  key={s}
                  className={s < Math.round(p.rating) ? "text-alt_color_b" : "text-secondary/25"}
                >
                  ★
                </span>
              ))}
            </span>
          </div>
          {/* a healthy SKU shows its tag; a loss-making one shows its margin */}
          <span
            className={`w-fit max-w-full truncate rounded-full px-1.5 py-[1px] font-mono-soft text-[7px] ${
              p.margin < 0 ? "bg-error/10 text-error" : "bg-secondary/10 text-secondary"
            }`}
          >
            {p.margin < 0 ? `${p.margin}%` : p.tag}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   CASES 09 → 12 — the displays the first eight never reached,
   and the two ideas the chrome only used to assert.

   09 HR        · the Document display: a cited passage, quoted
                  and lit where it decides the answer, with the
                  clause it overrules struck through beside it.
   10 Support   · the ticket queue: three rows, and the one that
                  is expensive rather than frequent.
   11 Marketing · public against private: what the web was
                  allowed to contribute, and what never left.
   12 PM        · the forecast cone: where the evidence stops,
                  drawn as a wall, and the projection behind it.

   Every one fits the same 104px well as the charts above, so no
   case ever resizes the card — and the card's height is what the
   blob's beat stops are measured from.
   ──────────────────────────────────────────────────────────── */
