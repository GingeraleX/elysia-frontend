/**
 * The mockup's beat sheet.
 *
 * One beat at a time, in this order: the question types, the trace arrives, the
 * evidence draws, the answer types, it holds, and the thread leaves. `atLeast`
 * is the whole sequencer's question — has the thread reached this beat yet? —
 * and it is a comparison on this array, not a set of booleans to keep in sync.
 */

export type OraclePhase = "question" | "trace" | "evidence" | "answer" | "hold" | "exit";

/**
 * The beat sheet. One beat arrives at a time, and each beat only schedules its
 * successor once the previous one is genuinely finished — so the thread always
 * reads in order, nothing snaps in ahead of its turn, and the next question can
 * never be glimpsed while the current answer is still on screen.
 */
export const ORACLE_FLOW: OraclePhase[] = [
  "question",
  "trace",
  "evidence",
  "answer",
  "hold",
  "exit",
];

/** has the thread reached — or already moved past — this beat? */
export const atLeast = (phase: OraclePhase, goal: OraclePhase) =>
  ORACLE_FLOW.indexOf(phase) >= ORACLE_FLOW.indexOf(goal);
