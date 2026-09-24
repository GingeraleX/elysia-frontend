/**
 * One message of a thread.
 *
 * The type upstream's debugging folder carried, kept because the feedback view
 * renders a thread with it — the transcript of the turn a vote was cast on.
 * The types of the view itself are gone with it: that view was replaced.
 */
export type DebugMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};
