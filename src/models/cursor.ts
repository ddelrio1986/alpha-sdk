/**
 * @module models/cursor
 * @description Cursor types for tracking progress through ledger/event streams.
 * Cursors enable resumable monitoring without re-scanning from genesis.
 */

/** Cursor kind discriminant. */
export type CursorKind = 'ledger' | 'paging_token' | 'event_sequence';

/** A typed cursor tracking position in a Stellar data stream. */
export interface Cursor {
  /** Discriminant for the cursor type. */
  readonly kind: CursorKind;
  /** The raw cursor value (ledger sequence or Horizon paging token). */
  readonly value: string;
  /** ISO-8601 timestamp when this cursor was last persisted. */
  readonly updatedAt: string;
  /** The ledger sequence this cursor corresponds to. */
  readonly ledgerSequence: number;
}

/** Persisted cursor state for a named monitor. */
export interface CursorState {
  /** Logical name of the monitor this cursor belongs to. */
  readonly monitorId: string;
  /** Current active cursor. */
  readonly cursor: Cursor;
  /** Number of times this cursor has been advanced. */
  readonly advanceCount: number;
  /** Whether unsafe rollbacks are explicitly permitted for this monitor. */
  readonly allowUnsafeRollback: boolean;
}

/** A cursor checkpoint stored for recovery purposes. */
export interface CursorCheckpoint {
  readonly monitorId: string;
  readonly cursor: Cursor;
  readonly checkpointedAt: string;
}
