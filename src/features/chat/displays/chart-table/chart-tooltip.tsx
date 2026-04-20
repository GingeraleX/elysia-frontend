/**
 * Shared chart tooltip for the chart-table displays.
 *
 * The four displays each carried their own copy typed `({ active, payload, label }:
 * any)`, whose payload entries were also `any`. Recharts hands over an array of
 * entries whose fields vary by chart type, so the honest type is a narrow local
 * interface rather than the library's generic — and one copy means a change to the
 * tooltip's markup lands in all four charts.
 *
 * `active`, `payload` and `label` are optional because Recharts renders the tooltip
 * outside an active point with them absent.
 */

export interface TooltipEntry {
  color?: string;
  dataKey?: string | number;
  /** Series value: a number, a label string, or a pre-formatted range. */
  value?: number | string;
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  /**
   * Round numeric values to two decimals. The line/scatter and histogram charts
   * display derived values; the bar chart shows the raw number.
   */
  roundValues?: boolean;
}

export function ChartTooltip({ active, payload, label, roundValues = false }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-background_alt border  border-foreground_alt rounded-lg  p-3">
      <p className="text-sm text-primary">{`${label ?? ""}`}</p>
      {payload.map((entry, index) => (
        <p key={index} className="text-sm" style={{ color: entry.color }}>
          {`${entry.dataKey ?? ""}: ${
            roundValues && typeof entry.value === "number"
              ? Number(entry.value.toFixed(2))
              : (entry.value ?? "")
          }`}
        </p>
      ))}
    </div>
  );
}
