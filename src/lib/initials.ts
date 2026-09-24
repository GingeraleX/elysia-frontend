/**
 * The two letters an avatar circle shows when no picture is set.
 *
 * The Settings › Profile preview and the sidebar/bubble circle are the same
 * avatar, so they derive their initials the same way: first + last word of a
 * multi-word name, the first two letters of a single word, and the caller's
 * fallback (usually the email's first two letters) when there is no name.
 */
export function initialsOf(name: string, fallback: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  const first = parts[0] ?? "";
  if (parts.length === 1) return first.substring(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? "";
  return (first.charAt(0) + last.charAt(0)).toUpperCase();
}
