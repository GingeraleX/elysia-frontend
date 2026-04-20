import { DebugMessage } from "../features/debugging/types";
import { CodePayload, Query } from "@/domain/chat";
import { v4 as uuidv4 } from "uuid";
import type { GraphPayload } from "@enviria/contracts";

export type FeedbackMetadata = {
  total_feedback: number;
  feedback_by_value?: {
    positive: number;
    negative: number;
    superpositive: number;
  };
  feedback_by_date: {
    [key: string]: {
      mean: number;
      count: number;
      positive: number;
      negative: number;
      superpositive: number;
    };
  };
};

export type QueryStats = {
  mean: number;
  maximum: number;
  minimum: number;
};

export type Feedback = {
  properties: { [key: string]: string };
  items: FeedbackItem[];
  error: string;
};

export type FeedbackItem = {
  conversation_history: DebugMessage[];
  route: string[];
  user_prompt: string;
  conversation_id: string;
  tasks_completed: TaskCompleted[];
  complex_lm_used: string;
  query_id: string;
  feedback: number;
  feedback_date: string;
  user_id: string;
  action_information: Action[];
  base_lm_used: string;
  current_message: string;
  time_taken_seconds: number;
  initialisation: string;
};

export type Action = {
  collection_name: string;
  action_name: string;
  return_type: string;
  output_type: string;
  code: CodePayload;
};

export type TaskCompleted = {
  prompt: string;
  task: Task[];
};

export type Task = {
  todo: string;
  count: number;
  extra_string: string;
  reasoning: string;
  task: string;
  action: boolean;
};

export type UserLimitResponse = {
  num_requests: number;
  max_requests: number;
};

export type Conversation = {
  enabled_collections: { [key: string]: boolean };
  id: string;
  name: string;
  /**
   * The canonical graph from /init/tree, shown by the flow view before the first
   * turn routes. Each turn's own graph + traversal edges live on its Query, not
   * here, so the nested base_tree/tree_update model is gone.
   */
  graph: GraphPayload | null;
  preset_id: string;
  queries: { [key: string]: Query };
  current: string;
  timestamp: Date;
  initialized: boolean;
  error: boolean;
};

export const initialConversation: Conversation = {
  id: uuidv4(),
  name: "New Conversation",
  error: false,
  timestamp: new Date(),
  enabled_collections: {},
  graph: null,
  preset_id: "canonical",
  current: "",
  queries: {},
  initialized: false,
};

// example_prompts removed — starter questions are now generated dynamically from
// the user's actual collections in CollectionContext.getRandomPrompts().
