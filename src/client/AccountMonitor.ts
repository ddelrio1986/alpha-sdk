/**
 * @module client/AccountMonitor
 * @description Polls Horizon for account activity and emits typed events.
 * Maintains cursor state for resumable monitoring across restarts.
 */

import type { HorizonProvider } from './HorizonProvider.js';
import type { SyncService } from './SyncService.js';
import type { AlertService } from './AlertService.js';
import type { AccountActivityRecord } from '../models/account.js';
import type { HorizonOperationEvent } from '../models/event.js';
import type { AccountMonitorConfig } from '../models/monitor.js';
import type { Cursor } from '../models/cursor.js';
import { nowIso } from '../utils/time.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type pino from 'pino';

/**
 * Callback invoked once per poll cycle with newly observed operations for an account.
 *
 * @param accountId - The Stellar account ID the operations belong to.
 * @param operations - Operations fetched since the last poll cycle.
 */
export type AccountEventHandler = (
  accountId: string,
  operations: HorizonOperationEvent[],
) => void | Promise<void>;

/** Configuration options for {@link AccountMonitor}. */
export interface AccountMonitorOptions {
  /** Monitor configuration (monitor ID, account IDs to watch, poll interval override). */
  readonly config: AccountMonitorConfig;
  /** Horizon provider used to fetch account operations. */
  readonly horizon: HorizonProvider;
  /** Sync service used to persist and resume cursor state per account. */
  readonly syncService: SyncService;
  /** Alert service used to evaluate account activity against rules. */
  readonly alertService: AlertService;
  /** Logger instance used for structured logging within the monitor. */
  readonly logger: pino.Logger;
  /** Default poll interval in ms, used when `config.pollIntervalMs` is not set. */
  readonly pollIntervalMs: number;
}

/**
 * Monitors one or more Stellar accounts for operation activity.
 * Emits operations to a registered handler and builds activity records
 * that feed into the alert evaluation pipeline.
 */
export class AccountMonitor {
  private readonly config: AccountMonitorConfig;
  private readonly horizon: HorizonProvider;
  private readonly sync: SyncService;
  private readonly alerts: AlertService;
  private readonly log: pino.Logger;
  private readonly pollIntervalMs: number;

  private _running = false;
  private _timer: ReturnType<typeof setTimeout> | null = null;
  private _handler: AccountEventHandler | null = null;

  constructor(options: AccountMonitorOptions) {
    this.config = options.config;
    this.horizon = options.horizon;
    this.sync = options.syncService;
    this.alerts = options.alertService;
    this.log = options.logger.child({ component: 'AccountMonitor', monitorId: options.config.monitorId });
    this.pollIntervalMs = options.config.pollIntervalMs ?? options.pollIntervalMs;
  }

  /**
   * Register an operation event handler.
   *
   * @param handler - Callback invoked with newly observed operations on each poll cycle.
   */
  onOperations(handler: AccountEventHandler): this {
    this._handler = handler;
    return this;
  }

  /**
   * Start polling for account activity.
   *
   * @throws {PulseerSdkError} if the monitor is already running.
   */
  async start(): Promise<void> {
    if (this._running) {
      throw new PulseerSdkError(
        ErrorCode.MONITOR_ALREADY_RUNNING,
        `AccountMonitor "${this.config.monitorId}" is already running`,
      );
    }
    this._running = true;
    this.log.info({ accounts: this.config.accountIds }, 'AccountMonitor started');
    await this._poll();
  }

  /** Gracefully stop polling after the current cycle completes. */
  stop(): void {
    this._running = false;
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    this.log.info('AccountMonitor stopped');
  }

  /** Returns true if the monitor is actively polling. */
  get isRunning(): boolean {
    return this._running;
  }

  private async _poll(): Promise<void> {
    if (!this._running) return;

    for (const accountId of this.config.accountIds) {
      try {
        await this._pollAccount(accountId);
      } catch (err) {
        this.log.error({ err, accountId }, 'Error polling account — continuing to next');
      }
    }

    if (this._running) {
      this._timer = setTimeout(() => {
        void this._poll();
      }, this.pollIntervalMs);
    }
  }

  private async _pollAccount(accountId: string): Promise<void> {
    const state = this.sync.getState(this.config.monitorId + ':' + accountId);
    const cursor = state?.cursor?.value;

    const operations = await this.horizon.getAccountOperations(accountId, cursor);

    if (operations.length === 0) return;

    const lastOp = operations[operations.length - 1];
    if (lastOp) {
      const newCursor: Cursor = {
        kind: 'paging_token',
        value: lastOp.pagingToken,
        updatedAt: nowIso(),
        ledgerSequence: lastOp.ledgerSequence,
      };
      await this.sync.advance({
        monitorId: this.config.monitorId + ':' + accountId,
        newCursor,
      });
    }

    // Build activity record for alert evaluation
    const activity: AccountActivityRecord = {
      accountId,
      fromLedger: operations[0]?.ledgerSequence ?? 0,
      toLedger: lastOp?.ledgerSequence ?? 0,
      operationCount: operations.length,
      transactionCount: new Set(operations.map((op) => op.txHash)).size,
      failedTransactionCount: operations.filter((op) => !op.transactionSuccessful).length,
    };

    await this.alerts.evaluateAccountActivity(activity);

    if (this._handler) {
      await this._handler(accountId, operations);
    }

    this.log.debug({ accountId, opCount: operations.length }, 'Account poll cycle complete');
  }
}
