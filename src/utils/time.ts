/**
 * @module utils/time
 * @description Time and timestamp utility functions.
 */

/**
 * Convert a Unix timestamp (seconds) to an ISO-8601 string.
 */
export function unixToIso(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toISOString();
}

/**
 * Convert an ISO-8601 string to a Unix timestamp in seconds.
 */
export function isoToUnix(iso: string): number {
  return Math.floor(new Date(iso).getTime() / 1000);
}

/**
 * Return the current UTC time as an ISO-8601 string.
 */
export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Return the current UTC time as Unix seconds.
 */
export function nowUnix(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * Calculate age in seconds of a ledger given its close timestamp.
 */
export function ledgerAgeSeconds(closedAtUnix: number): number {
  return nowUnix() - closedAtUnix;
}

/**
 * Format a duration in milliseconds as a human-readable string (e.g. "2m 34s").
 */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds}s`;
  return `${minutes}m ${seconds}s`;
}
