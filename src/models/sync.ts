/**
 * @module models/sync
 * @description Domain types for the sync and cursor management service.
 */

import type { Cursor } from './cursor.js';

/** Status of a sync operation. */
export type SyncStatus = 'idle' | 'syncing' | 'caught_up' | 'error';

/** Sync state for a named monitor. */
export interface SyncState {
  /** Monitor identifier this sync state belongs to. */
  readonly monitorId: string;
  /** Current sync operational status. */
  readonly status: SyncStatus;
  /** Current cursor position. */
  readonly cursor: Cursor | null;
  /** Ledger sequence of the chain tip at last check. */
  readonly chainTipLedger: number | null;
  /** Lag in ledgers between cursor and chain tip. */
  readonly lagLedgers: number | null;
  /** ISO-8601 timestamp of last successful sync cycle. */
  readonly lastSyncedAt: string | null;
  /** Error message if status is 'error'. */
  readonly errorMessage: string | null;
}

/** A sync advancement request. */
export interface SyncAdvanceRequest {
  /** Monitor identifier whose cursor should be advanced. */
  readonly monitorId: string;
  /** The new cursor position to advance to. */
  readonly newCursor: Cursor;
  /** Explicitly allow this advance even if it would roll back the cursor. */
  readonly allowRollback?: boolean | undefined;
}

/** Result of a sync advance operation. */
export interface SyncAdvanceResult {
  /** Whether the advance succeeded. */
  readonly success: boolean;
  /** Cursor position prior to this advance, or null if there was none. */
  readonly previousCursor: Cursor | null;
  /** Cursor position after this advance. */
  readonly newCursor: Cursor;
  /** Whether this advance rolled back the cursor to an earlier position. */
  readonly rolledBack: boolean;
}
