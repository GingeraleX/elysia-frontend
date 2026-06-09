/**
 * The mock payloads the oracle's displays render, written in the locale files as
 * JSON strings and parsed here.
 *
 * A landing page cannot ask a database for a demo answer, so each case's
 * evidence — the pivot table, the catalogue, the cited clause, the ticket queue
 * — travels with the copy. Every parser is total: a missing or malformed entry
 * falls back to the caller's default rather than throwing inside render, which
 * is what keeps a half-translated locale a cosmetic problem instead of a blank
 * page.
 */

/** i18n arrays are stored as JSON strings — same pattern as marqueeItems */
export function parseList(raw: string, fallback: string[]): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : fallback;
  } catch {
    return fallback;
  }
}

/** A mockable aggregation: one row per line, one cell per column. */
export function parseTable(raw: string, fallback: string[][]): string[][] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[][]) : fallback;
  } catch {
    return fallback;
  }
}

/** A mockable catalogue: mirrors ProductPayload's shape. */
export type CatalogueItem = {
  name: string;
  brand: string;
  price: number;
  rating: number;
  tag: string;
  margin: number;
};

export function parseCatalogue(raw: string, fallback: CatalogueItem[]): CatalogueItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CatalogueItem[]) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * A mockable document citation: mirrors what the chat's Document display shows
 * when an answer comes out of a file — the passage, where it lives, and which
 * clause wins when two of them disagree. `mark` is the substring the reader's
 * eye should land on, highlighted in place rather than paraphrased above.
 */
export type DocumentItem = {
  file: string;
  page: string;
  text: string;
  mark: string;
  /** "prevale" | "superata" — the verdict chip, already translated */
  verdict: string;
  wins: boolean;
};

export function parseDocuments(raw: string, fallback: DocumentItem[]): DocumentItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DocumentItem[]) : fallback;
  } catch {
    return fallback;
  }
}

/** A mockable ticket row: id, subject, severity, and what it costs per month. */
export type TicketItem = {
  id: string;
  subject: string;
  sev: string;
  cost: string;
};

export function parseTickets(raw: string, fallback: TicketItem[]): TicketItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TicketItem[]) : fallback;
  } catch {
    return fallback;
  }
}
