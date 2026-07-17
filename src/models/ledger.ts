/**
 * @module models/ledger
 * @description Domain types for Stellar ledger data.
 */

/** Parsed ledger header. */
export interface LedgerHeader {
  /** Ledger sequence number. */
  readonly sequence: number;
  /** Ledger hash. */
  readonly hash: string;
  /** Hash of the previous ledger. */
  readonly previousHash: string;
  /** Unix timestamp (seconds) of ledger close. */
  readonly closedAt: number;
  /** ISO-8601 close time string. */
  readonly closedAtIso: string;
  /** Total transaction count in this ledger. */
  readonly transactionCount: number;
  /** Total operation count across all transactions. */
  readonly operationCount: number;
  /** Failed transaction count. */
  readonly failedTransactionCount: number;
  /** Base fee in stroops. */
  readonly baseFeeInStroops: number;
  /** Base reserve in stroops. */
  readonly baseReserveInStroops: number;
}

/** A ledger range specification. */
export interface LedgerRange {
  /** First ledger sequence in the range (inclusive). */
  readonly fromSequence: number;
  /** Last ledger sequence in the range (inclusive). */
  readonly toSequence: number;
}
