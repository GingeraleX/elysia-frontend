"use client";

import { Fragment, useMemo, type ReactNode } from "react";
import { feedbackRatingKind } from "@enviria/contracts";
import { useLocalization } from "@/contexts/localization-context";
import type { ChatTurn } from "@/lib/chat-turns";
import type { SelfHealingErrorPayload, ViewEnvironmentPayload } from "@/domain/chat";
import {
  COLLECTION_SHAPE_LABELS,
  RATING_LABELS,
  SEARCH_TYPE_LABELS,
  SHAPE_FALLBACK_LABELS,
  SORT_DIRECTION_LABELS,
  STRATEGY_FALLBACK_LABELS,
  STRATEGY_LABELS,
  VERDICT_LABELS,
  explainTurn,
  filterClauseText,
} from "@/lib/trace-explainer";
import { explainTool } from "@/lib/tool-explainer";
import EnvironmentTable, { environmentTable } from "../environment-table";
import SelfHealingEntry from "../self-healing-entry";

/**
 * What the turn rested on.
 *
 * Two tiers, and the difference matters. The trace persisted the titles of the
 * documents a turn retrieved, so a reloaded conversation still says what was
 * found. The records themselves — the rows the tool returned — were streamed
 * once and are never persisted: they are the tenant's own data, far too large
 * to sit beside the transcript. So the titles are always here and the rows are
 * here while the session still has them, and the page never claims rows it
 * does not have.
 *
 * This is also where the merge repaired a loss. The reasoning view used to
 * render the trace *or* the streamed frames, so the moment a turn finished and
 * its trace arrived, the records it had read and any self-healing report
 * vanished. They are evidence of the turn, not an alternative to its trace,
 * and they now sit beside it.
 */

/** One named block of evidence. */
function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h4 className="text-[11px] font-medium uppercase tracking-wide text-secondary/60">{label}</h4>
      {children}
    </section>
  );
}

/** A list of named facts, read as a definition list rather than as prose. */
function Facts({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-[12.5px]">
      {rows.map(({ label, value }) => (
        <Fragment key={label}>
          <dt className="text-secondary/60">{label}</dt>
          <dd className="min-w-0 break-words text-primary/90">{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/**
 * The rows one tool returned.
 *
 * A hook cannot live inside a conditional, so the component that renders the
 * rows owns the memo.
 */
function EnvironmentRecords({ payload }: { payload: ViewEnvironmentPayload }) {
  const { t } = useLocalization();
  const { rows, header } = useMemo(
    () => environmentTable((payload.environment_preview ?? []) as Record<string, unknown>[]),
    [payload.environment_preview],
  );

  // What the tool was asked to look at, as the backend sent it: a list of keys
  // beside a parallel list of values. A key whose value never arrived is not a
  // fact about the turn, so it is left out rather than shown blank.
  const manifest = payload.metadata_keys
    .map((key, index) => ({ label: key, value: payload.metadata_values?.[index] }))
    .filter((fact) => fact.value !== undefined && fact.value !== null);

  return (
    <Section
      label={`${t("chat.viewEnvironmentTitle")} · ${t("chat.viewEnvironmentItems").replace("{count}", String(rows.length))}`}
    >
      <p className="text-[11.5px] text-secondary/60">
        {t("chat.viewEnvironmentTool")}: {payload.tool_names.join(", ")}
        {rows.length > 0 &&
          ` · ${t("chat.viewEnvironmentColumns").replace("{count}", String(Object.keys(header).length))}`}
      </p>
      {manifest.length > 0 && (
        <Facts rows={manifest.map((fact) => ({ ...fact, value: String(fact.value) }))} />
      )}
      {/* A tool that looked and found nothing is evidence too. Returning nothing
          here left the page blank, which reads as a broken view rather than as
          an answer. */}
      {rows.length === 0 ? (
        <p className="text-[12.5px] text-secondary/60">{t("chat.viewEnvironmentEmpty")}</p>
      ) : (
        <EnvironmentTable rows={rows} header={header} />
      )}
    </Section>
  );
}

interface EvidenceTabProps {
  /** The turn whose evidence is shown. */
  turn: ChatTurn | null;
}

const EvidenceTab = ({ turn }: EvidenceTabProps) => {
  const { t } = useLocalization();

  if (!turn) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-secondary/60">
        {t("chat.reasoningNoTurn")}
      </p>
    );
  }

  const explained = explainTurn(turn.trace);
  const sources = explained?.retrieved?.sources ?? [];
  const records = turn.entries.filter((entry) => entry.entryType === "view_environment");
  const reports = turn.entries.filter((entry) => entry.entryType === "self_healing");

  const shape = explained?.shape;
  const aggregation = explained?.aggregation;
  const failures = explained?.toolFailures ?? [];
  const rerun = explained?.rerunOf;
  const thinking = explained?.thinking ?? [];
  const reflection = explained?.reflection;

  const empty =
    sources.length === 0 &&
    records.length === 0 &&
    reports.length === 0 &&
    thinking.length === 0 &&
    failures.length === 0 &&
    !explained?.filter &&
    !shape &&
    !aggregation &&
    !explained?.strategy &&
    !reflection &&
    !rerun;

  if (empty) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-secondary/60">
        {t("chat.reasoningNoEvidence")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      {sources.length > 0 && (
        <Section
          label={`${t("chat.traceSources")} · ${explained?.retrieved?.count ?? sources.length}`}
        >
          <ul className="flex flex-col gap-0.5">
            {sources.map((source, index) => (
              <li
                key={`${source.id ?? source.title}-${index}`}
                className="truncate text-[12.5px] text-primary/85"
              >
                {source.title}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {explained?.filter && (
        <Section label={t("chat.traceFilter")}>
          <code className="overflow-x-auto rounded bg-foreground/5 px-1.5 py-0.5 font-mono text-[11px] text-primary/90">
            {explained.filter.text}
          </code>
          {explained.filter.clauses.length > 0 && (
            <ul className="flex flex-col gap-0.5">
              {explained.filter.clauses.map((clause, index) => (
                <li
                  key={`${clause.operator}-${index}`}
                  className="font-mono text-[11px] text-primary/80"
                >
                  {filterClauseText(clause)}
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {shape && (
        <Section label={t("chat.traceShape")}>
          <Facts
            rows={[
              { label: t("chat.traceShapeCollections"), value: shape.collections.join(", ") },
              ...(shape.collection_shapes && shape.collection_shapes.length > 0
                ? [
                    {
                      label: t("chat.traceShapeCollectionShape"),
                      value: shape.collection_shapes
                        .map(
                          (entry) =>
                            `${entry.collection} · ${t(COLLECTION_SHAPE_LABELS[entry.shape])}`,
                        )
                        .join(", "),
                    },
                  ]
                : []),
              {
                label: t("chat.traceShapeSearchType"),
                value: t(SEARCH_TYPE_LABELS[shape.search_type]),
              },
              ...(shape.asked_type
                ? [
                    {
                      label: t("chat.traceShapeAskedType"),
                      value: t(SEARCH_TYPE_LABELS[shape.asked_type]),
                    },
                  ]
                : []),
              ...(shape.sort
                ? [
                    {
                      label: t("chat.traceShapeSort"),
                      value: `${shape.sort.property} · ${t(SORT_DIRECTION_LABELS[shape.sort.direction])}`,
                    },
                  ]
                : []),
              { label: t("chat.traceShapeLimit"), value: shape.limit },
            ]}
          />
          {shape.fallback && (
            <p className="text-[11.5px] text-highlight/85">
              {t("chat.traceShapeFallback")}: {t(SHAPE_FALLBACK_LABELS[shape.fallback])}
            </p>
          )}
        </Section>
      )}

      {aggregation && (
        <Section label={t("chat.traceAggregation")}>
          <Facts
            rows={[
              {
                label: t("chat.traceAggregationCollections"),
                value: aggregation.collections.join(", "),
              },
              {
                label: t("chat.traceAggregationMetrics"),
                value: aggregation.metrics
                  .map((metric) =>
                    metric.property === undefined
                      ? metric.metric
                      : `${metric.metric} · ${metric.property}`,
                  )
                  .join(", "),
              },
              ...(aggregation.group_by
                ? [{ label: t("chat.traceAggregationGroupBy"), value: aggregation.group_by }]
                : []),
              { label: t("chat.traceAggregationGroups"), value: aggregation.groups },
              { label: t("chat.traceAggregationRecords"), value: aggregation.count },
            ]}
          />
        </Section>
      )}

      {explained?.strategy && (
        <Section label={t("chat.traceStrategy")}>
          <p className="text-[12.5px] text-primary/90">
            {t(STRATEGY_LABELS[explained.strategy.strategy])}
          </p>
          {explained.strategy.fallback && (
            // The reason the model's own strategy was not used: without it the
            // reader would take the strategy for the model's choice.
            <p className="text-[11.5px] text-highlight/85">
              {t("chat.traceStrategyFallback")}:{" "}
              {t(STRATEGY_FALLBACK_LABELS[explained.strategy.fallback])}
            </p>
          )}
        </Section>
      )}

      {reflection && (
        <Section label={t("chat.traceStepReflect")}>
          <div className="flex flex-col gap-1.5 rounded-md border border-border/50 bg-background_alt/25 p-2.5">
            <span className="w-fit rounded-full border border-highlight/30 bg-highlight/10 px-2 py-0.5 text-[11px] text-highlight/90">
              {t(VERDICT_LABELS[reflection.verdict])}
            </span>
            {reflection.issues.length > 0 && (
              <ul className="flex flex-col gap-0.5">
                {reflection.issues.map((issue, index) => (
                  <li key={`${issue}-${index}`} className="text-[12.5px] text-primary/85">
                    {issue}
                  </li>
                ))}
              </ul>
            )}
            {reflection.revised_answer && (
              // The alternative is folded away until the reader asks for it:
              // the answer that was streamed is the answer, and this is the
              // model's second opinion on it.
              <details className="text-[12.5px]">
                <summary className="cursor-pointer text-secondary/70">
                  {t("chat.traceRevisedAnswer")}
                </summary>
                <p className="mt-1 whitespace-pre-wrap leading-relaxed text-primary/85">
                  {reflection.revised_answer}
                </p>
              </details>
            )}
          </div>
        </Section>
      )}

      {thinking.map((entry) => (
        <Section
          key={entry.author}
          label={
            entry.author === "router" ? t("chat.traceRouterThinking") : t("chat.traceThinking")
          }
        >
          <p className="text-[12.5px] italic leading-relaxed text-secondary/85">{entry.summary}</p>
        </Section>
      ))}

      {failures.length > 0 && (
        <Section label={`${t("chat.traceToolFailures")} · ${failures.length}`}>
          <ul className="flex flex-col gap-1.5">
            {failures.map((failure, index) => {
              const named = explainTool(failure.tool);
              return (
                <li key={`${failure.tool}-${index}`} className="flex flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[12.5px] font-medium text-primary/90">
                      {named.labelKey ? t(named.labelKey) : named.id}
                    </span>
                    {/* Whether the turn carried on is what tells a failure the
                        walk recovered from apart from one that ended it. */}
                    <span className="text-[11.5px] text-highlight/85">
                      {failure.recovered
                        ? t("chat.traceToolRecovered")
                        : t("chat.traceToolNotRecovered")}
                    </span>
                  </span>
                  <span className="text-[12.5px] text-primary/80">{failure.error}</span>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {rerun && (
        // Which answer this turn replaces, and the rating it was run with: the
        // two facts that tell a re-run from an ordinary turn.
        <Section label={t("chat.traceRerunOf")}>
          <Facts
            rows={[
              {
                label: t("chat.nodeId"),
                value: <span className="font-mono text-[11.5px]">{rerun.query_id}</span>,
              },
              {
                label: t("chat.traceRerunRating"),
                value: t(RATING_LABELS[feedbackRatingKind(rerun.feedback)]),
              },
            ]}
          />
        </Section>
      )}

      {records.map((frame) => (
        <EnvironmentRecords
          key={`${frame.queryId}-${frame.messageId}`}
          payload={frame.message.payload as ViewEnvironmentPayload}
        />
      ))}

      {reports.map((report) => (
        <SelfHealingEntry
          key={`${report.queryId}-${report.messageId}`}
          payload={report.message.payload as SelfHealingErrorPayload}
        />
      ))}
    </div>
  );
};

export default EvidenceTab;
