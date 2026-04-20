/**
 * Shared shapes for the multi-step data-import flow (DataImportHub and its
 * section components). Kept in one place so the record/embedder types stay
 * consistent across the upload → configure → preview → mapping steps.
 */

/** A single parsed record from the uploaded file — a CSV row, a JSON/JSONL
 *  object, or a synthesised `{ id, content }` pair for plain-text files. */
export type ImportRecord = Record<string, unknown>;

/** The embedder the user picked on the configuration step. */
export interface EmbedderSelection {
  provider: string;
  model: string;
  vectorField: string;
}

/** How the chosen field will be vectorised. */
export interface VectorizerSelection {
  type: string;
  provider: string;
  model: string;
}

/** Payload emitted by EmbedderConfigSection when the user applies a config. */
export interface EmbedderConfigPayload {
  embedder: EmbedderSelection;
  vectorizer: VectorizerSelection;
}
