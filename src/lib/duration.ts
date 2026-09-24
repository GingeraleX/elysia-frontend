/** Time crosses here once: the store counts milliseconds, the reader reads seconds. */

export function msToSeconds(ms: number): number {
  return ms / 1000;
}

export function secondsToMs(seconds: number): number {
  // 1.24 * 1000 carries a float tail, and the backend stores the number as given.
  return Math.round(seconds * 1000);
}

export function formatDuration(ms: number): string {
  return `${Number((ms / 1000).toFixed(3))} s`;
}
