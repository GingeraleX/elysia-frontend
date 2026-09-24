/**
 * Evaluation section — the space's feedback dashboard, for admins.
 *
 * A tenant-wide summary (every vote cast by the space's members, rolled up by
 * value and by day) above the feedback viewer itself: the page of votes with
 * the transcript each was cast on. The summary reads /admin/feedback/summary
 * and the list /feedback/list, both tenant-scoped to the caller's token, so
 * the figures and the rows always agree.
 *
 * The chart draws in theme tokens (accent / highlight / error), not the fixed
 * hexes the old per-user dashboard used, so it re-themes with the rest of the app.
 *
 * In development a third panel offers the sample displays the display page
 * can render — the gallery the old Evaluation sidebar group used to carry.
 */

"use client";

import { useContext } from "react";
import { IoStatsChartOutline } from "react-icons/io5";
import { MdOutlineSpaceDashboard } from "react-icons/md";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { RouterContext } from "@/contexts/router-context";
import { useLocalization } from "@/contexts/localization-context";
import { useFeedbackSummary } from "@/lib/queries/feedback";
import FeedbackPage from "@/views/feedback-page";

// Every sample DisplayPage knows how to render. Keep the two lists in step:
// a type missing here is a display nobody can look at, and a type missing
// there is a dead gallery entry.
const SAMPLE_DISPLAYS = [
  { name: "Text Response", type: "text_response" },
  { name: "Initial Response", type: "initial_response" },
  { name: "Table", type: "table" },
  { name: "Tickets", type: "tickets" },
  { name: "Products", type: "product" },
  { name: "Document", type: "document" },
  { name: "Thread", type: "thread" },
  { name: "Single Message", type: "singleMessage" },
  { name: "Aggregation", type: "aggregation" },
  { name: "Chart", type: "chart" },
  { name: "Bar Chart", type: "bar_chart" },
  { name: "Histogram Chart", type: "histogram_chart" },
  { name: "Scatter / Line Chart", type: "scatter_or_line_chart" },
] as const;

/** One count, as a coloured figure. */
function Count({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className="flex flex-1 flex-col gap-1 rounded-lg border border-border/50 bg-background_alt/40 p-3">
      <span className="text-xs text-secondary">{label}</span>
      <span className={`text-2xl font-bold ${className}`}>{value.toLocaleString()}</span>
    </div>
  );
}

export default function EvaluationSection() {
  const { t } = useLocalization();
  const { changePage } = useContext(RouterContext);
  const { data: summary, isLoading, error } = useFeedbackSummary();

  // The tooltip labels are the same sentences the count figures use, so they
  // localize with the rest of the page rather than staying fixed English.
  const chartConfig = {
    superpositive: {
      label: t("settings.evaluation.superpositive"),
      color: "hsl(var(--highlight))",
    },
    positive: { label: t("settings.evaluation.positive"), color: "hsl(var(--accent))" },
    negative: { label: t("settings.evaluation.negative"), color: "hsl(var(--error))" },
  } satisfies ChartConfig;

  const chartData = (summary?.byDate ?? []).map((d) => ({
    day: d.day,
    superpositive: d.superpositive,
    positive: d.positive,
    negative: d.negative,
  }));

  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <PanelHeader
          icon={<IoStatsChartOutline />}
          iconClassName="bg-accent"
          title={t("settings.evaluation.title")}
        />
        <p className="text-sm text-secondary">{t("settings.evaluation.description")}</p>

        <PanelBody>
          {isLoading ? (
            <div className="h-[25vh] w-full animate-pulse rounded-lg bg-foreground/5" />
          ) : error || !summary ? (
            <Notice tone="error">{t("settings.evaluation.loadFailed")}</Notice>
          ) : summary.total === 0 ? (
            <EmptyState
              title={t("settings.evaluation.empty")}
              description={t("settings.evaluation.emptyDesc")}
            />
          ) : (
            <>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Count
                  label={t("settings.evaluation.total")}
                  value={summary.total}
                  className="text-primary"
                />
                <Count
                  label={t("settings.evaluation.superpositive")}
                  value={summary.byValue.superpositive}
                  className="text-highlight"
                />
                <Count
                  label={t("settings.evaluation.positive")}
                  value={summary.byValue.positive}
                  className="text-accent"
                />
                <Count
                  label={t("settings.evaluation.negative")}
                  value={summary.byValue.negative}
                  className="text-error"
                />
              </div>

              {chartData.length > 0 && (
                <ChartContainer config={chartConfig} className="max-h-[25vh] w-full">
                  <BarChart accessibilityLayer data={chartData}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="day" tickLine={false} tickMargin={10} axisLine={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="superpositive" fill="var(--color-superpositive)" radius={3} />
                    <Bar dataKey="positive" fill="var(--color-positive)" radius={3} />
                    <Bar dataKey="negative" fill="var(--color-negative)" radius={3} />
                  </BarChart>
                </ChartContainer>
              )}
            </>
          )}
        </PanelBody>
      </Panel>

      {/* The full tenant feedback list — the dashboard's own viewer. */}
      <FeedbackPage />

      {process.env.NODE_ENV === "development" && (
        <Panel>
          <PanelHeader
            icon={<MdOutlineSpaceDashboard />}
            iconClassName="bg-accent"
            title={t("evaluation.displays")}
          />
          <PanelBody>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_DISPLAYS.map((display) => (
                <Button
                  key={display.type}
                  size="sm"
                  variant="outline"
                  onClick={() => changePage("display", { type: display.type }, true)}
                >
                  {display.name}
                </Button>
              ))}
            </div>
          </PanelBody>
        </Panel>
      )}
    </div>
  );
}
