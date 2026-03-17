/** Keyed by model name; every value is that model's exchange for the turn. */
export type DebugResponse = Record<string, DebugModel>;

export type DebugModel = {
  model: string;
  chat: DebugMessage[][];
};

export type DebugMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};
