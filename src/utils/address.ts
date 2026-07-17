/**
 * @module utils/address
 * @description Stellar and Soroban address validation utilities.
 */

import { StrKey } from '@stellar/stellar-sdk';

/**
 * Returns true if the string is a valid Stellar account ID (G... public key).
 */
export function isValidAccountId(address: string): boolean {
  try {
    return StrKey.isValidEd25519PublicKey(address);
  } catch {
    return false;
  }
}

/**
 * Returns true if the string is a valid Soroban contract ID (C... address).
 */
export function isValidContractId(address: string): boolean {
  try {
    return StrKey.isValidContract(address);
  } catch {
    return false;
  }
}

/**
 * Returns true if the string looks like a valid transaction hash (64 hex chars).
 */
export function isValidTxHash(hash: string): boolean {
  return /^[0-9a-f]{64}$/i.test(hash);
}

/**
 * Truncate an address for display (first 6 + "..." + last 4).
 * @example truncateAddress("GABC...XYZ") → "GABC...XYZ"
 * @param address - The full address string to truncate.
 * @param prefixLen - Number of leading characters to keep. Defaults to 6.
 * @param suffixLen - Number of trailing characters to keep. Defaults to 4.
 */
export function truncateAddress(address: string, prefixLen = 6, suffixLen = 4): string {
  if (address.length <= prefixLen + suffixLen + 3) return address;
  return `${address.slice(0, prefixLen)}...${address.slice(-suffixLen)}`;
}
