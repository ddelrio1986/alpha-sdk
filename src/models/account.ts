/**
 * @module models/account
 * @description Domain types for Stellar account state and activity.
 */

/** A Stellar account ID (G... public key). */
export type AccountId = string;

/** A single account balance entry. */
export interface AccountBalance {
  /** Asset code, e.g. "XLM" or "USDC". */
  readonly assetCode: string;
  /** Asset issuer account ID, or "native" for XLM. */
  readonly assetIssuer: string;
  /** Balance in stroops for XLM, or canonical decimal string for other assets. */
  readonly balance: string;
  /** Whether this is the native XLM balance. */
  readonly isNative: boolean;
}

/** Summarised account state snapshot. */
export interface AccountSnapshot {
  /** Stellar account ID. */
  readonly accountId: AccountId;
  /** Ledger sequence at which this snapshot was captured. */
  readonly ledgerSequence: number;
  /** Unix timestamp (seconds) of the ledger close. */
  readonly ledgerClosedAt: number;
  /** All balances held by the account. */
  readonly balances: readonly AccountBalance[];
  /** Sequence number of the account on-chain. */
  readonly sequenceNumber: string;
  /** Number of subentries (trustlines, offers, etc.). */
  readonly subentryCount: number;
}

/** Lightweight account activity record. */
export interface AccountActivityRecord {
  /** The account being monitored. */
  readonly accountId: AccountId;
  /** Start of the ledger range (inclusive). */
  readonly fromLedger: number;
  /** End of the ledger range (inclusive). */
  readonly toLedger: number;
  /** Total operations observed in this range. */
  readonly operationCount: number;
  /** Total transactions observed in this range. */
  readonly transactionCount: number;
  /** Count of failed transactions. */
  readonly failedTransactionCount: number;
}
