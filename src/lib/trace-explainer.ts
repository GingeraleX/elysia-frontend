/**
 * Reading a persisted turn trace.
 *
 * The trace is the backend's structured record of a turn: which tool was
 * chosen, what was retrieved, how long each step took. The explainer is the
 * reading of it — the handful of facts a reader asks for, in the order they
 * ask for them.
 *
 * It is a pure function of the trace so it can be tested without a renderer
 * and reused by every surface that wants to explain a turn. Nothing here
 * invents a fact: a trace without a reason has no reason, and the caller
 * shows nothing rather than a placeholder.
 */

import type {
  AppliedAggregation,
  AppliedFilter,
  AppliedFilterClause,
  AppliedShape,
  AppliedStrategy,
  CollectionShape,
  FeedbackRatingKind,
  RerankOutcome,
  ReflectVerdict,
  RetrievalStrategy,
  RuleFired,
  SearchType,
  ShapeFallback,
  SortDirection,
  StrategyFallback,
  ToolFailure,
  TraceRetrieval,
  TraceStep,
  TraceStepKind,
  TurnReplay,
  TurnTrace,
} from "@enviria/contracts";
import { isReasoningEntry, type Message } from "@/domain/chat";

/**
 * The label of each kind of step.
 *
 * A total map: a step of a kind this reader does not know would otherwise
 * render an empty row, and the kinds come from the backend. Every page that
 * names a step reads it here, because a kind labelled twice is a kind that will
 * drift.
 */
export const STEP_LABELS: Record<TraceStepKind, string> = {
  route: "chat.traceStepRoute",
  retrieve: "chat.traceStepRetrieve",
  aggregate: "chat.traceStepAggregate",
  answer: "chat.traceStepAnswer",
  title: "chat.traceStepTitle",
  reflect: "chat.traceStepReflect",
  rerank: "chat.traceStepRerank",
  summarise: "chat.traceStepSummarise",
};

/**
 * The label of each verdict a reflection may reach.
 *
 * A total map, for the same reason the step labels are one: a verdict the
 * reader does not know would render as an empty badge.
 */
export const VERDICT_LABELS: Record<ReflectVerdict, string> = {
  ok: "chat.traceVerdictOk",
  revise: "chat.traceVerdictRevise",
  unsupported: "chat.traceVerdictUnsupported",
};

/**
 * The outcomes of a re-rank that a reader is told about.
 *
 * The ones that need saying: a re-ranker that could not do its work. A re-rank
 * that applied needs no word of explanation — the model and the duration
 * already say it ran — and one that was never asked for is a setting the
 * reader can see for themselves, not an event of the turn.
 */
export type ExplainedRerankOutcome = Exclude<RerankOutcome, "applied" | "off">;

/**
 * The label of each outcome a reader is told about.
 *
 * A total map over the outcomes that need saying, for the same reason the step
 * labels are one: an outcome the reader does not know would render as an empty
 * line.
 */
export const RERANK_OUTCOME_LABELS: Record<ExplainedRerankOutcome, string> = {
  "no-endpoint": "chat.traceRerankNoEndpoint",
  "no-credential": "chat.traceRerankNoCredential",
  failed: "chat.traceRerankFailed",
};

/**
 * The label of each mode a search can run in.
 *
 * A total map, for the same reason the step labels are one: a mode the reader
 * does not know would render as an empty badge, and the modes come from the
 * backend.
 */
export const SEARCH_TYPE_LABELS: Record<SearchType, string> = {
  hybrid: "chat.traceSearchTypeHybrid",
  keyword: "chat.traceSearchTypeKeyword",
  vector: "chat.traceSearchTypeVector",
  filterOnly: "chat.traceSearchTypeFilterOnly",
};

/**
 * The label of each direction a search can be ordered in.
 *
 * A total map, for the same reason: an order the reader cannot read is not an
 * order.
 */
export const SORT_DIRECTION_LABELS: Record<SortDirection, string> = {
  ascending: "chat.traceSortAscending",
  descending: "chat.traceSortDescending",
};

/**
 * The label of each shape a collection can be searched in.
 *
 * A total map, for the same reason: a chunked collection is searched as its
 * chunks and a plain one as whole records, and a reader who cannot tell the
 * two apart cannot tell what the answer was taken from.
 */
export const COLLECTION_SHAPE_LABELS: Record<CollectionShape, string> = {
  plain: "chat.traceCollectionShapePlain",
  chunked: "chat.traceCollectionShapeChunked",
};

/**
 * The label of each reason the model's own shape of the search was not used.
 *
 * A total map, for the same reason. The reason is the only thing that tells a
 * fixed search apart from a search the model chose, so it must be readable.
 */
export const SHAPE_FALLBACK_LABELS: Record<ShapeFallback, string> = {
  unavailable: "chat.traceShapeFallbackUnavailable",
  unreadable: "chat.traceShapeFallbackUnreadable",
  unknownCollection: "chat.traceShapeFallbackUnknownCollection",
  unknownSearchType: "chat.traceShapeFallbackUnknownSearchType",
  unknownSortProperty: "chat.traceShapeFallbackUnknownSortProperty",
  unknownProperty: "chat.traceShapeFallbackUnknownProperty",
  unknownMetric: "chat.traceShapeFallbackUnknownMetric",
  uncompilableFilter: "chat.traceShapeFallbackUncompilableFilter",
};

/**
 * The label of each strategy a turn can retrieve with.
 *
 * A total map, for the same reason the step labels are one: "the answer came
 * from a conversation" and "the answer came from a document" are different
 * claims, and a reader who cannot read the strategy cannot tell them apart.
 */
export const STRATEGY_LABELS: Record<RetrievalStrategy, string> = {
  conversation: "chat.traceStrategyConversation",
  message: "chat.traceStrategyMessage",
  document: "chat.traceStrategyDocument",
  aggregate: "chat.traceStrategyAggregate",
};

/**
 * The label of each reason the model's own strategy was not used.
 *
 * A total map, for the same reason: the reason is the only thing that tells a
 * strategy the model chose apart from the one the turn fell back to.
 */
export const STRATEGY_FALLBACK_LABELS: Record<StrategyFallback, string> = {
  unavailable: "chat.traceStrategyFallbackUnavailable",
  unreadable: "chat.traceStrategyFallbackUnreadable",
  unknownStrategy: "chat.traceStrategyFallbackUnknownStrategy",
  unavailableStrategy: "chat.traceStrategyFallbackUnavailableStrategy",
};

/**
 * The label of each kind of rating.
 *
 * A total map, for the same reason the step labels are one: a rating the
 * reader does not know would render as an empty badge, and the kinds come
 * from the shared vocabulary rather than from the panel.
 */
export const RATING_LABELS: Record<FeedbackRatingKind, string> = {
  negative: "chat.traceRatingNegative",
  positive: "chat.traceRatingPositive",
  superpositive: "chat.traceRatingSuperpositive",
};

/** Which model thought: the one that chose the tool, or the one that answered. */
export type ThinkingAuthor = "router" | "answer";

/** One model's own thinking, as the backend summarised it. */
export interface ThinkingSummary {
  author: ThinkingAuthor;
  summary: string;
}

/** What the reflection thought of the answer. */
export interface TurnReflection {
  /** What it concluded. */
  verdict: ReflectVerdict;
  /** What it objected to. */
  issues: string[];
  /**
   * A better answer.
   *
   * It is offered beside the answer that was streamed, never in its place.
   */
  revised_answer?: string;
}

/** What a finished turn did, in the order a reader asks for it. */
export interface TurnExplainer {
  /** The tool the router chose. */
  tool?: string;
  /**
   * The tools the turn ran, in the order it ran them.
   *
   * One tool for a turn that routed: the router chose it and the turn ran it.
   * Several for a fan-out, where several sources ran at once and the router
   * was never asked — the turn's own steps are then the only thing that says
   * what it did.
   */
  tools: string[];
  /** Why it chose it, in the reader's language. */
  reason?: string;
  /** The documents the turn retrieved. */
  retrieved?: TraceRetrieval;
  /**
   * The filter the turn asked the database with.
   *
   * Absent for a turn that searched without one: the reader learns that from
   * the step's own kind, not from a missing field.
   */
  filter?: AppliedFilter;
  /**
   * The shape of the search the turn ran.
   *
   * Absent for a turn that ran no search of its own: the reader learns that
   * from the step's own kind, not from a missing field.
   */
  shape?: AppliedShape;
  /**
   * The aggregation the turn computed.
   *
   * Absent for a turn that computed nothing: a reader learns that from the
   * step's own kind, not from a missing field.
   */
  aggregation?: AppliedAggregation;
  /**
   * The strategy the turn retrieved with.
   *
   * Absent for a turn that chose no strategy: a reader learns that from the
   * step's own kind, not from a missing field.
   */
  strategy?: AppliedStrategy;
  /** The turn answered from the web instead of from the knowledge base. */
  fromWeb: boolean;
  /** The web search failed, so the answer rests on what was retrieved. */
  webFailed: boolean;
  /** The router had to settle for another tool than the one it asked for. */
  fallback: boolean;
  /** The models' own thinking, when the provider exposed any. */
  thinking: ThinkingSummary[];
  /** The reflection on the answer, when the tenant asked for one. */
  reflection?: TurnReflection;
  /**
   * How many hops the turn's walk took.
   *
   * Absent for a turn that recorded no walk: the reader learns that from the
   * trace's own shape, not from a missing field.
   */
  hops?: number;
  /**
   * The hop budget ended the turn.
   *
   * A turn that chose to stop and a turn the budget cut short are two
   * different things, and only this flag tells them apart.
   */
  budgetHit?: boolean;
  /**
   * The rule that decided a hop.
   *
   * Absent for a turn the router decided: a branch the rule took and a branch
   * the router chose are two different decisions about the same turn, and only
   * this tells them apart.
   */
  ruleFired?: RuleFired;
  /**
   * The tools that failed during the turn.
   *
   * Absent for a turn where every tool worked: a turn that found nothing and
   * a turn whose search broke are two different things, and only this tells
   * them apart.
   */
  toolFailures?: ToolFailure[];
  /**
   * The turn this one re-runs, when it is a re-run.
   *
   * Absent for an ordinary turn: a re-run is an event of the turn, and a turn
   * that is not a re-run says nothing about one. The two runs are told apart
   * by this and by nothing else — the answer the reader already saw is not
   * rewritten.
   */
  rerunOf?: TurnReplay;
  /** The steps of the turn, in the order they happened. */
  steps: TraceStep[];
  /** How long the turn took. */
  duration_ms: number;
}

/** The tool that answers from the live internet rather than from the tenant's data. */
const WEB_TOOL = "web_search";

/**
 * The name of the creation time.
 *
 * It is the database's own and no collection declares it, so a clause that
 * compares it names no property — the panel names it instead.
 */
const CREATION_TIME = "creationTime";

/**
 * One clause of a filter, as a reader reads it.
 *
 * The filter's own vocabulary — the same symbols its text uses — so the two
 * views of one filter say the same thing.
 */
export function filterClauseText(clause: AppliedFilterClause): string {
  const target = clause.property ?? CREATION_TIME;
  const subject = clause.length === true ? `${target}.length` : target;
  if (clause.value === undefined) return `${subject} ${clause.operator}`;
  return `${subject} ${clause.operator} ${filterValueText(clause.value)}`;
}

/**
 * A value as it reads.
 *
 * A text as it was written, a list as its elements, and anything else as the
 * plain form of itself: the panel shows what was asked for, not a rendering of
 * it.
 */
function filterValueText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return `[${value.map(filterValueText).join(", ")}]`;
  if (value !== null && typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * The step of a kind, if the turn has one.
 *
 * Exported because two surfaces read the same trace: a step of a kind read
 * twice is a step of a kind that will drift.
 */
export function stepOf(trace: TurnTrace, kind: TraceStep["kind"]): TraceStep | undefined {
  return trace.steps.find((step) => step.kind === kind);
}

/**
 * The tools the turn ran, in the order it ran them.
 *
 * A turn that routed names the tool the router chose. A turn that never routed
 * — a fan-out, where the sources ran at once — names every tool its own steps
 * ran: without this a reader is told nothing, and a turn that gathered from
 * two sources is as nameless as a turn that did nothing.
 *
 * The retrieval steps are the ones that name a tool, and a tool that ran twice
 * is named once: a reader is told what the turn looked at, not how often.
 */
export function toolsOf(trace: TurnTrace | null | undefined): string[] {
  if (!trace) return [];
  const route = stepOf(trace, "route");
  if (route?.tool) return [route.tool];

  const tools: string[] = [];
  for (const step of trace.steps) {
    if (step.kind !== "retrieve" && step.kind !== "aggregate") continue;
    if (!step.tool || tools.includes(step.tool)) continue;
    tools.push(step.tool);
  }
  return tools;
}

/**
 * The trace read as an explanation.
 *
 * `null` for a turn without a trace: a turn that is still in flight has none
 * yet, and the caller falls back to the live entries in that case.
 */
export function explainTurn(trace: TurnTrace | null | undefined): TurnExplainer | null {
  if (!trace) return null;

  const route = stepOf(trace, "route");
  const retrieve = stepOf(trace, "retrieve");
  const aggregate = stepOf(trace, "aggregate");
  const answer = stepOf(trace, "answer");
  const reflect = stepOf(trace, "reflect");

  const thinking: ThinkingSummary[] = [];
  if (route?.thinking_summary) thinking.push({ author: "router", summary: route.thinking_summary });
  if (answer?.thinking_summary)
    thinking.push({ author: "answer", summary: answer.thinking_summary });

  // A reflect step without a verdict says nothing: the step is there, the
  // judgement is not.
  const reflection: TurnReflection | undefined = reflect?.verdict
    ? {
        verdict: reflect.verdict,
        issues: reflect.issues ?? [],
        ...(reflect.revised_answer ? { revised_answer: reflect.revised_answer } : {}),
      }
    : undefined;

  // The strategy rides on the step that carried the work: the retrieval, or the
  // aggregation when the turn computed statistics instead of retrieving
  // documents. It is read off whichever step carries one.
  const strategyStep = trace.steps.find((step) => step.strategy !== undefined);

  return {
    ...(route?.tool ? { tool: route.tool } : {}),
    tools: toolsOf(trace),
    ...(route?.reason ? { reason: route.reason } : {}),
    ...(retrieve?.retrieved ? { retrieved: retrieve.retrieved } : {}),
    ...(retrieve?.filter ? { filter: retrieve.filter } : {}),
    ...(retrieve?.shape ? { shape: retrieve.shape } : {}),
    ...(aggregate?.aggregation ? { aggregation: aggregate.aggregation } : {}),
    ...(strategyStep?.strategy ? { strategy: strategyStep.strategy } : {}),
    fromWeb: route?.tool === WEB_TOOL,
    // The only note a retrieval carries is the web search's own error, so a
    // retrieval that failed to reach the web says so here.
    webFailed: retrieve?.note !== undefined,
    fallback: route?.fallback === true,
    thinking,
    ...(reflection ? { reflection } : {}),
    ...(trace.hops !== undefined ? { hops: trace.hops } : {}),
    ...(trace.budget_hit !== undefined ? { budgetHit: trace.budget_hit } : {}),
    ...(trace.rule_fired !== undefined ? { ruleFired: trace.rule_fired } : {}),
    // The failures of the turn, when it had any: an empty list is no list.
    ...(trace.tool_failures && trace.tool_failures.length > 0
      ? { toolFailures: trace.tool_failures }
      : {}),
    // The turn this one re-runs, when it is a re-run of one.
    ...(trace.rerun_of !== undefined ? { rerunOf: trace.rerun_of } : {}),
    steps: trace.steps,
    duration_ms: trace.duration_ms,
  };
}

/**
 * The outcome of a re-rank that a reader must be told about.
 *
 * A re-ranker that did not do its work is otherwise invisible: the records
 * kept their hybrid order, exactly as they would have if no re-ranker had ever
 * been asked for. So the outcome that explains an inert re-ranker is returned,
 * and the outcomes that need no explanation are not.
 */
export function explainedRerankOutcome(step: TraceStep): ExplainedRerankOutcome | undefined {
  const outcome = step.rerank_outcome;
  if (outcome === undefined || outcome === "applied" || outcome === "off") return undefined;
  return outcome;
}

/**
 * Whether a step reports something a reader should see.
 *
 * A re-rank step that says the turn did not re-rank does not: "no re-ranker
 * was chosen" is a setting the reader can see for themselves, not an event of
 * the turn. Every other re-rank outcome is worth showing — a re-ranker that
 * ran, and a re-ranker that could not.
 */
function isVisibleStep(step: TraceStep): boolean {
  return !(step.kind === "rerank" && step.rerank_outcome === "off");
}

/**
 * The steps a reader is shown.
 *
 * The title step is left out: naming a conversation is bookkeeping, not
 * something a reader of the reasoning view is asking about. Its verbatim
 * bodies are still on the Prompts page, which is where every call is listed.
 */
export function visibleSteps(steps: readonly TraceStep[]): TraceStep[] {
  return steps.filter((step) => step.kind !== "title" && isVisibleStep(step));
}

/** What a turn offers the reasoning view: its lines and its trace. */
export interface ExplainableTurn {
  messages: readonly Message[];
  trace?: TurnTrace | null;
}

/**
 * Whether a conversation has anything to explain.
 *
 * A turn explains itself through the lines the backend streamed while it
 * worked, or through the trace it persisted — so a conversation read back from
 * the server is as explainable as one that is still running. A conversation
 * with neither has nothing to show, and offering the view anyway would read
 * as a broken page.
 */
export function hasExplainableTurn(queries: Record<string, ExplainableTurn>): boolean {
  return Object.values(queries).some(
    (query) => query.messages.some(isReasoningEntry) || (query.trace?.steps.length ?? 0) > 0,
  );
}
