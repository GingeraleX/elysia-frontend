/**
 * Reading a persisted turn trace.
 *
 * The backend writes the trace into the conversation's own JSON, so the
 * frontend meets it as untrusted data: a conversation saved before the trace
 * existed carries no `trace` key at all, and a hand-edited one can carry
 * anything. The decoder therefore builds the object field by field and drops
 * what it cannot read, rather than asserting a shape and hoping.
 *
 * The shape itself is not repeated here. `@enviria/contracts` owns it — the
 * schema and the vocabularies alike — so the backend that writes the trace and
 * this reader cannot drift apart: the same reason the flow view's
 * `graph`/`edges` are imported rather than declared.
 *
 * The vocabularies are imported for the same reason as the shape. This reader
 * used to carry its own copy of the step kinds, the thinking states and the
 * verdicts, and a kind the backend added vanished from the panel the moment it
 * was recorded — the reader dropped what it did not know.
 */

import {
  AGGREGATION_METRICS,
  COLLECTION_SHAPES,
  REFLECT_VERDICTS,
  RERANK_OUTCOMES,
  SEARCH_TYPES,
  SHAPE_FALLBACKS,
  SORT_DIRECTIONS,
  THINKING_STATES,
  TRACE_STEP_KINDS,
  type AppliedAggregation,
  type AppliedAggregationMetric,
  type AppliedCollectionShape,
  type AppliedFilter,
  type AppliedFilterClause,
  type AppliedShape,
  type AppliedSort,
  type RuleFired,
  type ToolFailure,
  type TracePromptSection,
  type TraceRetrieval,
  type TraceSource,
  type TraceStep,
  type TurnReplay,
  type TurnTrace,
} from "@enviria/contracts";
import { list, maybeOneOf, rec } from "@/lib/queries/narrow";

/** A string, or nothing when the stored trace did not carry one. */
function optStr(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** A finite number, or nothing. */
function optNum(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** A boolean, or nothing — a step that does not mention the flag has not set it. */
function optBool(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function decodeSource(value: unknown): TraceSource | null {
  const source = rec(value);
  const title = optStr(source.title);
  // A source without a title names nothing, so it is dropped rather than
  // rendered as an empty row.
  if (title === undefined) return null;
  const id = optStr(source.id);
  return { title, ...(id !== undefined ? { id } : {}) };
}

function decodeRetrieval(value: unknown): TraceRetrieval | null {
  const retrieval = rec(value);
  const count = optNum(retrieval.count);
  if (count === undefined) return null;
  return { count, sources: list(retrieval.sources, decodeSource) };
}

/**
 * One section of the prompt's anatomy.
 *
 * A section without a name or without a size says nothing, so it is dropped:
 * the anatomy is a set of bars, and a bar with no label is not one.
 */
function decodePromptSection(value: unknown): TracePromptSection | null {
  const section = rec(value);
  const name = optStr(section.name);
  const chars = optNum(section.chars);
  if (name === undefined || chars === undefined) return null;
  return { name, chars };
}

/**
 * One issue the reflection objected to.
 *
 * An issue that is not a string says nothing, so it is dropped rather than
 * rendered as an empty bullet.
 */
function decodeIssue(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/**
 * One clause of a filter that was applied.
 *
 * A clause without an operator says nothing about what was compared, so it is
 * dropped rather than rendered as an empty row.
 */
function decodeFilterClause(value: unknown): AppliedFilterClause | null {
  const clause = rec(value);
  const operator = optStr(clause.operator);
  if (operator === undefined) return null;
  const property = optStr(clause.property);
  const length = optBool(clause.length);
  const compared = clause.value;
  return {
    operator,
    ...(property !== undefined ? { property } : {}),
    ...(length !== undefined ? { length } : {}),
    ...(compared !== undefined ? { value: compared } : {}),
  };
}

/**
 * The filter a step applied.
 *
 * A filter without its text says nothing about what was asked for, so it is
 * dropped: the reader is not offered a filter there is no way to read.
 */
function decodeFilter(value: unknown): AppliedFilter | null {
  const filter = rec(value);
  const text = optStr(filter.text);
  if (text === undefined) return null;
  return { text, clauses: list(filter.clauses, decodeFilterClause) };
}

/**
 * One collection a search was run against.
 *
 * A name that is not a name says nothing, so it is dropped rather than shown
 * as an empty row.
 */
function decodeCollection(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * The order a search asked for.
 *
 * An order without a property or without a direction says nothing about what
 * was ordered, so it is dropped rather than shown as an empty row.
 */
function decodeSort(value: unknown): AppliedSort | null {
  const sort = rec(value);
  const property = optStr(sort.property);
  const direction = maybeOneOf(sort.direction, SORT_DIRECTIONS);
  if (property === undefined || direction === undefined) return null;
  return { property, direction };
}

/**
 * One collection, and the shape it was searched in.
 *
 * A collection without a name, or one whose shape this reader does not know,
 * says nothing about how it was searched — so it is dropped rather than shown
 * as a guess.
 */
function decodeCollectionShape(value: unknown): AppliedCollectionShape | null {
  const entry = rec(value);
  const collection = decodeCollection(entry.collection);
  const shape = maybeOneOf(entry.shape, COLLECTION_SHAPES);
  if (collection === null || shape === undefined) return null;
  return { collection, shape };
}

/**
 * The shape of the search a step ran.
 *
 * A shape without its collections, without a mode or without a limit says
 * nothing about how the question was asked of the database, so it is dropped
 * rather than half-read. The rest is read field by field: a reason the model
 * did not know is dropped, and the shape is kept.
 */
function decodeShape(value: unknown): AppliedShape | null {
  const shape = rec(value);
  const collections = list(shape.collections, decodeCollection);
  const searchType = maybeOneOf(shape.search_type, SEARCH_TYPES);
  const limit = optNum(shape.limit);
  if (collections.length === 0 || searchType === undefined || limit === undefined) return null;

  const askedType = maybeOneOf(shape.asked_type, SEARCH_TYPES);
  const sort = decodeSort(shape.sort);
  const fallback = maybeOneOf(shape.fallback, SHAPE_FALLBACKS);
  const collectionShapes = list(shape.collection_shapes, decodeCollectionShape);

  return {
    collections,
    search_type: searchType,
    ...(askedType !== undefined ? { asked_type: askedType } : {}),
    ...(sort ? { sort } : {}),
    limit,
    ...(fallback !== undefined ? { fallback } : {}),
    ...(collectionShapes.length > 0 ? { collection_shapes: collectionShapes } : {}),
  };
}

/**
 * One metric the database computed.
 *
 * A metric the reader does not know is dropped rather than shown as a guess:
 * a metric that is not in the vocabulary was not computed by this system.
 */
function decodeMetric(value: unknown): AppliedAggregationMetric | null {
  const metric = rec(value);
  const name = maybeOneOf(metric.metric, AGGREGATION_METRICS);
  if (name === undefined) return null;
  const property = optStr(metric.property);
  return { metric: name, ...(property !== undefined ? { property } : {}) };
}

/**
 * The aggregation a step computed.
 *
 * An aggregation without its collections, without its metrics or without its
 * counts says nothing about what was computed, so it is dropped rather than
 * half-read: the reader is not offered numbers with no meaning.
 */
function decodeAggregation(value: unknown): AppliedAggregation | null {
  const aggregation = rec(value);
  const collections = list(aggregation.collections, decodeCollection);
  const metrics = list(aggregation.metrics, decodeMetric);
  const groups = optNum(aggregation.groups);
  const count = optNum(aggregation.count);
  if (collections.length === 0 || metrics.length === 0) return null;
  if (groups === undefined || count === undefined) return null;

  const groupBy = optStr(aggregation.group_by);
  return {
    collections,
    metrics,
    ...(groupBy !== undefined ? { group_by: groupBy } : {}),
    groups,
    count,
  };
}

function decodeStep(value: unknown): TraceStep | null {
  const step = rec(value);
  const kind = maybeOneOf(step.kind, TRACE_STEP_KINDS);
  // A step of an unknown kind is a step from a newer backend. Dropping it
  // keeps the rest of the trace readable instead of failing the whole turn.
  if (kind === undefined) return null;

  const retrieved = decodeRetrieval(step.retrieved);
  const thinking = maybeOneOf(step.thinking, THINKING_STATES);
  const promptSections = list(step.prompt_sections, decodePromptSection);
  const verdict = maybeOneOf(step.verdict, REFLECT_VERDICTS);
  const issues = list(step.issues, decodeIssue);
  const rerankOutcome = maybeOneOf(step.rerank_outcome, RERANK_OUTCOMES);

  return {
    kind,
    tool: optStr(step.tool),
    reason: optStr(step.reason),
    model: optStr(step.model),
    provider: optStr(step.provider),
    preset: optStr(step.preset),
    fallback: optBool(step.fallback),
    duration_ms: optNum(step.duration_ms),
    retrieved: retrieved ?? undefined,
    filter: decodeFilter(step.filter) ?? undefined,
    shape: decodeShape(step.shape) ?? undefined,
    aggregation: decodeAggregation(step.aggregation) ?? undefined,
    // An empty anatomy is no anatomy: the field is left out so the reader is
    // not offered a prompt with no sections in it.
    ...(promptSections.length > 0 ? { prompt_sections: promptSections } : {}),
    prompt_chars: optNum(step.prompt_chars),
    response_chars: optNum(step.response_chars),
    thinking,
    thinking_summary: optStr(step.thinking_summary),
    note: optStr(step.note),
    verdict,
    // No issues is no list: the field is left out rather than shown as an
    // empty one.
    ...(issues.length > 0 ? { issues } : {}),
    rerank_outcome: rerankOutcome,
    revised_answer: optStr(step.revised_answer),
  };
}

/**
 * The rule that decided a hop.
 *
 * A rule without a tool names no branch, so it is dropped: the reader is told
 * which tool a rule took, and a rule that took none was no rule at all.
 */
function decodeRuleFired(value: unknown): RuleFired | null {
  const rule = rec(value);
  const tool = optStr(rule.tool);
  if (tool === undefined) return null;
  return { tool };
}

/**
 * One tool that failed.
 *
 * A failure without a tool, without an error, or without the flag that says
 * whether the turn carried on says nothing a reader can be shown, so it is
 * dropped rather than half-read: the reader is told that a tool broke, or
 * nothing at all.
 */
function decodeToolFailure(value: unknown): ToolFailure | null {
  const failure = rec(value);
  const tool = optStr(failure.tool);
  const error = optStr(failure.error);
  const recovered = optBool(failure.recovered);
  if (tool === undefined || error === undefined || recovered === undefined) return null;
  return { tool, error, recovered };
}

/**
 * The turn a re-run re-runs.
 *
 * A marker without the turn's id names no answer, so it is dropped: the reader
 * is told which answer this is not, or nothing at all.
 */
function decodeTurnReplay(value: unknown): TurnReplay | null {
  const replay = rec(value);
  const queryId = optStr(replay.query_id);
  const feedback = optNum(replay.feedback);
  if (queryId === undefined || feedback === undefined) return null;
  return { query_id: queryId, feedback };
}

/**
 * The persisted trace of one turn, or nothing when the turn has none.
 *
 * A conversation saved before the trace existed has no trace; a trace from a
 * newer backend has a version this reader does not know. Both read as "no
 * trace" rather than as an error, because the reasoning view falls back to
 * the live socket entries either way.
 */
export function decodeTurnTrace(value: unknown): TurnTrace | null {
  const trace = rec(value);
  if (trace.version !== 1) return null;
  const duration = optNum(trace.duration_ms);
  if (duration === undefined) return null;
  const hops = optNum(trace.hops);
  const budgetHit = optBool(trace.budget_hit);
  const ruleFired = decodeRuleFired(trace.rule_fired);
  const toolFailures = list(trace.tool_failures, decodeToolFailure);
  const rerunOf = decodeTurnReplay(trace.rerun_of);
  return {
    version: 1,
    steps: list(trace.steps, decodeStep),
    duration_ms: duration,
    // A turn that recorded no walk says nothing about one: the fields are left
    // out rather than filled with a zero that would read as "the turn walked
    // nowhere".
    ...(hops !== undefined ? { hops } : {}),
    ...(budgetHit !== undefined ? { budget_hit: budgetHit } : {}),
    // The same for a rule: a turn the router decided carries none.
    ...(ruleFired ? { rule_fired: ruleFired } : {}),
    // The same for the failures: no failure is no list, so the field is left
    // out rather than shown as an empty one.
    ...(toolFailures.length > 0 ? { tool_failures: toolFailures } : {}),
    // The same for the re-run: an ordinary turn is not a re-run of anything,
    // and a panel that claimed it was would be describing a second answer the
    // reader never saw.
    ...(rerunOf ? { rerun_of: rerunOf } : {}),
  };
}
