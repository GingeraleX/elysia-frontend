/**
 * Narrowing primitives for Eden responses.
 *
 * Eden hands back `data` typed as whatever the route returns, which at the network
 * boundary is JSON: a record whose fields may be missing, renamed or of another
 * type. The frontend used to bridge that gap with `value as unknown as DomainType`,
 * which asserts the shape and defers every mistake to runtime — a renamed field
 * became `undefined` in the UI, silently.
 *
 * These helpers read a field and fall back when it is not what the type promises,
 * so each decoder constructs the domain object instead of asserting it. `oneOf`
 * exists because `allowed.includes(value)` needs a cast to return the literal
 * union; iterating the tuple does not.
 */

import { isRecord } from "./eden";

export function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function nullableStr(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function bool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function parseDateValue(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

/** The ISO representation shared by the wire format and Eden's date-reviving parser. */
export function iso(value: unknown, fallback = ""): string {
  return parseDateValue(value)?.toISOString() ?? fallback;
}

export function strArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

/** A record of unknown values, or an empty one. */
export function rec(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

/** The array, decoded element by element, dropping what the decoder rejects. */
export function list<T>(value: unknown, decode: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const item of value) {
    const decoded = decode(item);
    if (decoded !== null) out.push(decoded);
  }
  return out;
}

/** A record decoded value by value, dropping what the decoder rejects. */
export function mapOf<T>(value: unknown, decode: (item: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isRecord(value)) return out;
  for (const [key, item] of Object.entries(value)) {
    const decoded = decode(item);
    if (decoded !== null) out[key] = decoded;
  }
  return out;
}

/**
 * One of a fixed set of literals, without the cast an `includes` check would need.
 *
 * `maybeOneOf` is the strict half: it reports "not one of these" as `undefined`,
 * which is what a decoder needs when an unknown value means "drop this record".
 */
export function maybeOneOf<const T extends readonly unknown[]>(
  value: unknown,
  allowed: T,
): T[number] | undefined {
  for (const candidate of allowed) if (candidate === value) return candidate;
  return undefined;
}

export function oneOf<const T extends readonly unknown[]>(
  value: unknown,
  allowed: T,
  fallback: T[number],
): T[number] {
  return maybeOneOf(value, allowed) ?? fallback;
}

/** A two-string tuple (graph edges) or nothing. */
export function stringPair(value: unknown): [string, string] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [from, to] = value;
  return typeof from === "string" && typeof to === "string" ? [from, to] : null;
}
