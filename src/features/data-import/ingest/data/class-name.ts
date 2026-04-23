/**
 * Weaviate class names, as the import page has to produce them.
 *
 * The rule mirrors the backend's `toWeaviateClassName`: a class name must start
 * with an uppercase letter and may only contain `[A-Za-z0-9_]`. The page applies
 * it on every keystroke rather than at submit time, so the field cannot hold a
 * name the backend would reject — a user sees the transformation as they type
 * instead of getting an error after choosing their files.
 */

/** The longest class name Weaviate accepts. */
export const MAX_CLASS_NAME = 200;

/** The prefix given to a name that sanitises to nothing, e.g. "!!!". */
export const FALLBACK_PREFIX = "Collection_";

/**
 * Sanitise a user-typed collection name into a Weaviate class name.
 *
 * `now` is the fallback suffix: a name made only of punctuation sanitises to the
 * empty string, and the page still needs something to send. It is a parameter
 * rather than a `Date.now()` inside the function so the fallback is assertable.
 */
export function sanitizeClassName(raw: string, now: number): string {
  const name = raw
    .trim()
    .replace(/[^a-zA-Z0-9_]+/g, "_") // non-alphanumeric → _
    .replace(/^[_0-9]+/, "") // strip leading underscores/digits
    .slice(0, MAX_CLASS_NAME);
  if (!name) return `${FALLBACK_PREFIX}${now}`;
  return name.charAt(0).toUpperCase() + name.slice(1);
}
