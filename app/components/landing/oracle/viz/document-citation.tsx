"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { FileText } from "lucide-react";
import { parseDocuments, type DocumentItem } from "../copy";

/** 09 · document display — the answer, quoted from the file it came out of. */
export function DocumentCitation() {
  const { t } = useLocalization();
  const docs = parseDocuments(t("landing.oracle9Document"), []);

  /* The marked substring is lifted out of the quote and lit, so the clause
     that decides the answer is the thing the eye lands on. The clause it
     overrules stays quoted too — struck through, but not hidden: an AI that
     only shows the line that suits it is the one nobody trusts. */
  const quoted = (d: DocumentItem) => {
    const at = d.mark ? d.text.indexOf(d.mark) : -1;
    if (at < 0) return d.text;
    return (
      <>
        {d.text.slice(0, at)}
        <span className={d.wins ? "bg-accent/20 text-primary" : undefined}>{d.mark}</span>
        {d.text.slice(at + d.mark.length)}
      </>
    );
  };

  return (
    <div className="flex w-full flex-col gap-1.5">
      {docs.map((d, i) => (
        <div
          key={d.file}
          className={`oracle-in rounded-r-lg border-l-2 px-2 py-1 ${
            d.wins ? "border-accent bg-accent/10" : "border-border/60 bg-background_alt/40"
          }`}
          style={{ animationDelay: `${i * 0.18}s` }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <FileText
                className={`h-2.5 w-2.5 shrink-0 ${d.wins ? "text-accent" : "text-secondary/40"}`}
              />
              <span className="truncate font-mono-soft text-[8px] uppercase tracking-[0.1em] text-secondary/60">
                {d.file} · {d.page}
              </span>
            </span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-[1px] font-mono-soft text-[7px] uppercase tracking-[0.12em] ${
                d.wins ? "bg-accent/15 text-accent" : "bg-secondary/10 text-secondary/50"
              }`}
            >
              {d.verdict}
            </span>
          </div>
          <p
            className={`mt-[3px] text-[9px] leading-snug ${
              d.wins ? "text-primary/90" : "text-secondary/45 line-through decoration-secondary/30"
            }`}
          >
            «{quoted(d)}»
          </p>
        </div>
      ))}
    </div>
  );
}
