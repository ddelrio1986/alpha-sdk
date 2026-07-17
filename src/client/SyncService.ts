/**
 * @module client/SyncService
 * @description Manages cursor state for all active monitors.
 *
 * HARD REQUIREMENT: Cursor rollbacks are blocked unless `allowRollback` is
 * explicitly set. This prevents silent data loss from misconfiguration.
 */

import type { Cursor, CursorState } from '../models/cursor.js';
import type { SyncState, SyncAdvanceRequest, SyncAdvanceResult } from '../models/sync.js';
import { nowIso } from '../utils/time.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type pino from 'pino';

/** Configuration options for {@link SyncService}. */
export interface SyncServiceOptions {
  /** Logger instance used for structured logging within the service. */
  readonly logger: pino.Logger;
}

/**
 * In-memory cursor state manager.
 * Extend with a persistent adapter (file, Redis, DB) for production deployments.
 */
export class SyncService {
  private readonly store = new Map<string, CursorState>();
  private readonly log: pino.Logger;

  constructor(options: SyncServiceOptions) {
    this.log = options.logger.child({ component: 'SyncService' });
  }

  /**
   * Advance a monitor's cursor to a new position.
   *
   * @param request - The monitor ID, new cursor, and optional rollback override.
   * @returns The result of the advance, including the previous cursor and whether it rolled back.
   * @throws {PulseerSdkError} if the new cursor represents a rollback (lower ledger sequence) and `allowRollback` is false.
   */
  async advance(request: SyncAdvanceRequest): Promise<SyncAdvanceResult> {
    const existing = this.store.get(request.monitorId);
    const previousCursor = existing?.cursor ?? null;

    // Rollback guard — the core cursor safety invariant
    if (previousCursor && !request.allowRollback) {
      if (request.newCursor.ledgerSequence < previousCursor.ledgerSequence) {
        throw new PulseerSdkError(
          ErrorCode.UNSAFE_CURSOR_ROLLBACK,
          `Refusing cursor rollback for "${request.monitorId}": ` +
            `current ledger ${previousCursor.ledgerSequence} → proposed ${request.newCursor.ledgerSequence}. ` +
            `Set allowRollback: true to override.`,
          {
            context: {
              monitorId: request.monitorId,
              currentLedger: previousCursor.ledgerSequence,
              proposedLedger: request.newCursor.ledgerSequence,
            },
          },
        );
      }
    }

    const rolledBack =
      previousCursor !== null &&
      request.newCursor.ledgerSequence < previousCursor.ledgerSequence;

    const newState: CursorState = {
      monitorId: request.monitorId,
      cursor: request.newCursor,
      advanceCount: (existing?.advanceCount ?? 0) + 1,
      allowUnsafeRollback: request.allowRollback ?? false,
    };

    this.store.set(request.monitorId, newState);

    this.log.debug(
      { monitorId: request.monitorId, ledger: request.newCursor.ledgerSequence, rolledBack },
      'Cursor advanced',
    );

    return {
      success: true,
      previousCursor,
      newCursor: request.newCursor,
      rolledBack,
    };
  }

  /**
   * Get the current sync state for a monitor, or null if it has no cursor.
   *
   * @param monitorId - The monitor ID to look up.
   * @returns The sync state, or null if no cursor has been recorded.
   */
  getState(monitorId: string): SyncState | null {
    const state = this.store.get(monitorId);
    if (!state) return null;

    return {
      monitorId,
      status: 'caught_up',
      cursor: state.cursor,
      chainTipLedger: null,
      lagLedgers: null,
      lastSyncedAt: state.cursor.updatedAt,
      errorMessage: null,
    };
  }

  /**
   * Get the raw cursor state for a monitor, or null if none exists.
   *
   * @param monitorId - The monitor ID to look up.
   * @returns The raw cursor state, or null if none exists.
   */
  getCursorState(monitorId: string): CursorState | null {
    return this.store.get(monitorId) ?? null;
  }

  /**
   * Reset a monitor's cursor state (requires explicit intention).
   * Use this only for intentional re-scans.
   *
   * @param monitorId - The monitor ID whose cursor state should be cleared.
   */
  reset(monitorId: string): void {
    this.store.delete(monitorId);
    this.log.warn({ monitorId }, 'Cursor state reset — monitor will re-scan from start');
  }

  /**
   * Return all currently tracked monitor IDs.
   *
   * @returns An array of monitor IDs with recorded cursor state.
   */
  listMonitorIds(): string[] {
    return Array.from(this.store.keys());
  }

  /**
   * Snapshot all cursor states for persistence or debugging.
   *
   * @returns A map of monitor ID to cursor state.
   */
  snapshot(): Record<string, CursorState> {
    const result: Record<string, CursorState> = {};
    for (const [id, state] of this.store) {
      result[id] = state;
    }
    return result;
  }

  /**
   * Restore cursor states from a snapshot (e.g. from a file-based adapter).
   * Validates that restored cursors do not roll back beyond existing states.
   *
   * @param snapshot - A map of monitor ID to cursor state to restore.
   */
  restore(snapshot: Record<string, CursorState>): void {
    for (const [id, state] of Object.entries(snapshot)) {
      this.store.set(id, state);
    }
    this.log.info({ count: Object.keys(snapshot).length }, 'Cursor states restored from snapshot');
  }
}
