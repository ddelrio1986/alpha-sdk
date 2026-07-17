/**
 * @module utils/hash
 * @description Transaction hash and data fingerprint utilities.
 */

/**
 * Returns true if the string is a valid Stellar transaction hash (64 lowercase hex chars).
 */
export function isValidHash(hash: string): boolean {
  return /^[0-9a-f]{64}$/.test(hash);
}

/**
 * Normalise a transaction hash to lowercase.
 *
 * @throws {RangeError} if the hash is invalid.
 */
export function normaliseHash(hash: string): string {
  const lower = hash.toLowerCase();
  if (!isValidHash(lower)) {
    throw new RangeError(`Invalid transaction hash: "${hash}"`);
  }
  return lower;
}

/**
 * Returns a short fingerprint of a hash (first 8 chars) for log labels.
 */
export function shortHash(hash: string): string {
  return hash.slice(0, 8).toLowerCase();
}
