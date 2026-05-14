/**
 * @module models/event
 * @description Domain types for Soroban contract events and Horizon operation events.
 */

/** Canonical event source discriminant. */
export type EventSource = 'soroban' | 'horizon';

/** Soroban contract event type as returned by the RPC. */
export type SorobanEventType = 'contract' | 'system' | 'diagnostic';

/**
 * Normalised Soroban contract event.
 * Produced by the sorobanEvent parser from raw RPC responses.
 */
export interface SorobanEvent {
  /** Unique event ID (ledgerSequence-txIndex-eventIndex format). */
  readonly id: string;
  /** Contract that emitted the event. */
  readonly contractId: string;
  /** Ledger sequence in which the event occurred. */
  readonly ledgerSequence: number;
  /** Unix timestamp (seconds) of the ledger close. */
  readonly ledgerClosedAt: number;
  /** Transaction hash that produced this event. */
  readonly txHash: string;
  /** Event type. */
  readonly type: SorobanEventType;
  /** Ordered list of topic values (XDR-decoded and JSON-serialised). */
  readonly topics: readonly string[];
  /** Event value (XDR-decoded and JSON-serialised). */
  readonly value: string;
  /** Index of the event within its transaction. */
  readonly eventIndex: number;
}

/** A normalised Horizon operation event. */
export interface HorizonOperationEvent {
  /** Horizon-assigned paging token. */
  readonly pagingToken: string;
  /** Ledger sequence in which the operation was included. */
  readonly ledgerSequence: number;
  /** Unix timestamp (seconds) of the ledger close. */
  readonly ledgerClosedAt: number;
  /** Transaction hash. */
  readonly txHash: string;
  /** Horizon operation type, e.g. "payment", "create_account". */
  readonly operationType: string;
  /** Source account of the operation. */
  readonly sourceAccount: string;
  /** Whether the parent transaction succeeded. */
  readonly transactionSuccessful: boolean;
  /** Structured operation fields (type-dependent). */
  readonly fields: Record<string, unknown>;
}
