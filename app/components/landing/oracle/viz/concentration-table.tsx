"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { parseTable } from "../copy";

/** 07 · aggregation + DataTable — the pivot, with the product's own table chrome. */
export function ConcentrationTable() {
  const { t } = useLocalization();
  const [head = [], ...rows] = parseTable(t("landing.oracle7Table"), []);

  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          <th className="w-[14px] pb-1 text-left font-mono-soft text-[7px] font-normal uppercase tracking-[0.12em] text-secondary/40">
            #
          </th>
          {head.map((h, i) => (
            <th
              key={h}
              className={`pb-1 font-mono-soft text-[7px] font-normal uppercase tracking-[0.12em] text-secondary/40 ${
                i === head.length - 1 ? "text-right" : "text-left"
              }`}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          const rest = i === rows.length - 1;
          return (
            <tr
              key={row[0]}
              className={`trace-row ${i % 2 === 1 ? "bg-background_alt/70" : ""}`}
              style={{ animationDelay: `${0.1 + i * 0.1}s` }}
            >
              <td className="py-[3px] pr-1 font-mono-soft text-[8px] text-secondary/40">{i + 1}</td>
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={`whitespace-nowrap py-[3px] pr-1 text-[9px] leading-tight ${
                    j === row.length - 1
                      ? `text-right font-medium ${rest ? "text-error" : "text-accent"}`
                      : rest
                        ? "italic text-secondary/55"
                        : "text-primary/85"
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
