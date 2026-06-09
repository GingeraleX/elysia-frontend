/**
 * Whether this file set can be ingested in this stack mode.
 *
 * The rule is not "can the pipeline start" but "will it produce records". On a
 * local stack each mode loads a different slot, and a mode whose extractor
 * cannot read the file types in the queue will run to completion and store
 * nothing. The page therefore decides before the click, and says which of the
 * two ways the set is unusable:
 *
 *  - images (or PDFs) with no OCR slot — Flash cannot see, so nothing extracts;
 *  - anything non-text in a chat mode, where only the text preprocessor is up.
 *
 * Text files are the exception in the other direction: they extract in every
 * mode, but a chat mode's extractor is weaker than the ingestion one, so that is
 * a warning rather than a block.
 */

/** MIME types the text preprocessor handles without a vision model. */
export const TEXT_MIMES: ReadonlySet<string> = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
]);

export const PDF_MIME = "application/pdf";

/** The parts of a `File` this module needs. `File` satisfies it. */
export interface FileLike {
  name: string;
  type: string;
}

/** What the queue contains, in the terms the guard cares about. */
export interface FileSetAnalysis {
  /** Every file is plain text, and there is at least one. */
  allFilesAreText: boolean;
  /** At least one file is not plain text. */
  hasNonTextFiles: boolean;
  /** Every file is plain text or a PDF, and there is at least one. */
  allFilesArePdfOrText: boolean;
  /** At least one PDF is queued. */
  hasPdf: boolean;
  /** At least one image is queued — the case that needs the OCR slot. */
  hasImageFiles: boolean;
}

/** The stack the guard runs against. */
export interface IngestContext {
  isLocal: boolean;
  stackMode: string;
  stackBooting: boolean;
}

/** What the execute card shows, and whether the button is enabled. */
export interface IngestGuard {
  /** Text-only in a chat mode: allowed, but quality will be lower. */
  showSoftWarning: boolean;
  /** A PDF in a chat mode: text comes out via pdf-parse, without vision. */
  hasPdfInChatMode: boolean;
  /** Blocked because the set needs the OCR slot. */
  blockedByImages: boolean;
  /** Blocked because the set is neither text nor PDF-only. */
  blockedByNonText: boolean;
  safeToIngest: boolean;
}

/** Modes that run an extractor able to read any of the accepted file types. */
const FULL_EXTRACTION_MODES = ["ingestion", "ingestion-full", "ocr-solo", "big_brain"];

/** Modes that only run the Flash slot, whose text extractor is the weaker one. */
const CHAT_MODES = ["conversation", "flash"];

/**
 * Modes whose extractor is at least as good as the ingestion one for text, so a
 * text-only queue is not worth a warning. `ocr-solo` is deliberately absent: its
 * vision model has to OCR the text too, which is where the quality drop comes
 * from.
 */
const NO_TEXT_WARNING_MODES = ["ingestion", "ingestion-full", "big_brain"];

/**
 * Classify the queue by MIME.
 *
 * `File.type` is empty often enough (`.md`, `.docx`) that the caller supplies
 * `mimeOf` as the fallback rather than this module guessing.
 */
export function analyzeFileSet(
  files: readonly FileLike[],
  mimeOf: (filename: string) => string,
): FileSetAnalysis {
  const mime = (file: FileLike) => file.type || mimeOf(file.name);
  const hasFiles = files.length > 0;
  return {
    allFilesAreText: hasFiles && files.every((file) => TEXT_MIMES.has(mime(file))),
    hasNonTextFiles: files.some((file) => !TEXT_MIMES.has(mime(file))),
    allFilesArePdfOrText:
      hasFiles && files.every((file) => TEXT_MIMES.has(mime(file)) || mime(file) === PDF_MIME),
    hasPdf: files.some((file) => mime(file) === PDF_MIME),
    hasImageFiles: files.some((file) => mime(file).startsWith("image/")),
  };
}

/**
 * Decide what the run button and its warnings should say.
 *
 * Cloud has nothing to decide: the extraction service takes every accepted type,
 * so the guard is always open. Locally, a booting stack blocks everything (the
 * slots exist but are not serving yet), and otherwise the mode decides.
 */
export function ingestGuard(analysis: FileSetAnalysis, context: IngestContext): IngestGuard {
  const { isLocal, stackMode, stackBooting } = context;
  const isChatMode = CHAT_MODES.includes(stackMode);

  const showSoftWarning =
    isLocal &&
    !stackBooting &&
    analysis.allFilesAreText &&
    !NO_TEXT_WARNING_MODES.includes(stackMode);

  const safeToIngest =
    !isLocal ||
    (!stackBooting &&
      (analysis.allFilesAreText ||
        (analysis.allFilesArePdfOrText && isChatMode) ||
        FULL_EXTRACTION_MODES.includes(stackMode)));

  return {
    showSoftWarning,
    hasPdfInChatMode: isLocal && isChatMode && analysis.hasPdf,
    blockedByImages: isLocal && !safeToIngest && analysis.hasImageFiles,
    blockedByNonText:
      isLocal && !safeToIngest && !analysis.hasImageFiles && analysis.hasNonTextFiles,
    safeToIngest,
  };
}
