/**
 * The two shapes the import page passes between its pieces.
 *
 * Both were inline annotations on `useState`, which forced every component that
 * read them to restate the shape.
 */

/** Per-file extraction progress, driven by `ingestion_progress` frames. */
export type FileProgress = Map<string, { step: string; count?: number }>;

/** One websocket frame, as the debug panel shows it. */
export type PipelineLog = {
  ts: string;
  type: string;
  summary: string;
  raw: string;
};
