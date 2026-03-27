"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { parseTickets } from "../copy";

/** 10 · ticket display — the queue, ranked by what it costs rather than by
    how loud it is. The top row is the answer; the other two are the proof it
    was not picked for being the most frequent. */
export function TicketStack() {
  const { t } = useLocalization();
  const tickets = parseTickets(t("landing.oracle10Tickets"), []);

  return (
    <div className="flex w-full flex-col gap-1 self-start pt-1">
      {tickets.map((k, i) => {
        const top = i === 0;
        return (
          <div
            key={k.id}
            className={`oracle-in flex items-center gap-2 rounded-md border px-2 py-[5px] ${
              top ? "border-error/35 bg-error/10" : "border-border/50 bg-background_alt/40"
            }`}
            style={{ animationDelay: `${i * 0.13}s` }}
          >
            <span
              className={`shrink-0 font-mono-soft text-[8px] ${
                top ? "text-error" : "text-secondary/40"
              }`}
            >
              {k.id}
            </span>
            <span
              className={`min-w-0 flex-1 truncate text-[9px] ${
                top ? "text-primary" : "text-secondary/65"
              }`}
            >
              {k.subject}
            </span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-[1px] font-mono-soft text-[7px] uppercase tracking-[0.1em] ${
                top ? "bg-error/15 text-error" : "bg-secondary/10 text-secondary/50"
              }`}
            >
              {k.sev}
            </span>
            <span
              className={`w-[40px] shrink-0 text-right font-mono-soft text-[9px] ${
                top ? "font-medium text-error" : "text-secondary/55"
              }`}
            >
              {k.cost}
            </span>
          </div>
        );
      })}
    </div>
  );
}
