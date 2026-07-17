/**
 * @module utils/amount
 * @description Safe XLM/asset amount utilities using BigInt stroops.
 * Never use floating-point arithmetic for Stellar amounts — precision errors
 * on financial data are unacceptable. All XLM is handled in stroops (1 XLM = 10_000_000 stroops).
 */

const STROOPS_PER_XLM = 10_000_000n;

/**
 * Convert a decimal XLM string (e.g. "100.5000000") to stroops as BigInt.
 *
 * @throws {RangeError} if the input is not a valid decimal string.
 */
export function xlmToStroops(xlmString: string): bigint {
  const trimmed = xlmString.trim();
  if (!/^\d+(\.\d{0,7})?$/.test(trimmed)) {
    throw new RangeError(`Invalid XLM amount string: "${xlmString}"`);
  }

  const [intPart = '0', fracPart = ''] = trimmed.split('.');
  const paddedFrac = fracPart.padEnd(7, '0').slice(0, 7);
  return BigInt(intPart) * STROOPS_PER_XLM + BigInt(paddedFrac);
}

/**
 * Convert stroops (BigInt) to a decimal XLM string with 7 decimal places.
 */
export function stroopsToXlm(stroops: bigint): string {
  const absStroops = stroops < 0n ? -stroops : stroops;
  const intPart = absStroops / STROOPS_PER_XLM;
  const fracPart = (absStroops % STROOPS_PER_XLM).toString().padStart(7, '0');
  const sign = stroops < 0n ? '-' : '';
  return `${sign}${intPart}.${fracPart}`;
}

/**
 * Compare two XLM decimal strings.
 * @returns negative if a < b, 0 if equal, positive if a > b.
 */
export function compareXlm(a: string, b: string): number {
  const aStroops = xlmToStroops(a);
  const bStroops = xlmToStroops(b);
  if (aStroops < bStroops) return -1;
  if (aStroops > bStroops) return 1;
  return 0;
}

/**
 * Returns true if the XLM amount string exceeds the given stroops threshold.
 */
export function exceedsThreshold(xlmString: string, thresholdStroops: bigint): boolean {
  return xlmToStroops(xlmString) > thresholdStroops;
}

/**
 * Add two XLM decimal strings and return the result as a decimal string.
 */
export function addXlm(a: string, b: string): string {
  return stroopsToXlm(xlmToStroops(a) + xlmToStroops(b));
}
