/**
 * @module models/transaction
 * @description Domain types for Stellar transactions.
 */

/** Normalised Stellar transaction record. */
export interface TransactionRecord {
  /** Transaction hash (64-character hex). */
  readonly hash: string;
  /** Ledger sequence in which the transaction was included. */
  readonly ledgerSequence: number;
  /** Unix timestamp (seconds) of the ledger close. */
  readonly ledgerClosedAt: number;
  /** ISO-8601 ledger close timestamp. */
  readonly ledgerClosedAtIso: string;
  /** Account that submitted the transaction. */
  readonly sourceAccount: string;
  /** Account sequence number used in this transaction. */
  readonly sourceAccountSequence: string;
  /** Whether the transaction succeeded on-chain. */
  readonly successful: boolean;
  /** Fee charged in stroops. */
  readonly feeCharged: string;
  /** Maximum fee the submitter was willing to pay. */
  readonly maxFee: string;
  /** Number of operations in the transaction. */
  readonly operationCount: number;
  /** Result code string from Stellar (e.g. "tx_success", "tx_failed"). */
  readonly resultCode: string;
  /** Horizon paging token for cursor-based pagination. */
  readonly pagingToken: string;
  /** Optional memo type. */
  readonly memoType: string | null;
  /** Optional memo value. */
  readonly memo: string | null;
}

/** A lookup result wrapping a transaction with enrichment. */
export interface TransactionLookupResult {
  readonly transaction: TransactionRecord;
  /** Whether the transaction's operation results have been decoded. */
  readonly enriched: boolean;
}
