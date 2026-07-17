/**
 * @module client/ContractMonitor
 * @description Polls Soroban RPC for contract events with cursor-based resumption.
 * Applies topic filters and feeds matched events into the alert pipeline.
 */

import type { SorobanRpcProvider } from './SorobanRpcProvider.js';
import type { SyncService } from './SyncService.js';
import type { AlertService } from './AlertService.js';
import type { SorobanEvent } from '../models/event.js';
import type { ContractMonitorConfig } from '../models/monitor.js';
import type { Cursor } from '../models/cursor.js';
import { filterContractEvents } from '../parsers/contractEvent.js';
import { nowIso } from '../utils/time.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type pino from 'pino';

/**
 * Callback invoked once per poll cycle with newly matched contract events.
 *
 * @param events - Contract events matched since the last poll cycle.
 */
export type ContractEventHandler = (events: SorobanEvent[]) => void | Promise<void>;

/** Configuration options for {@link ContractMonitor}. */
export interface ContractMonitorOptions {
  /** Monitor configuration (monitor ID, contract ID, topic filters, poll interval override). */
  readonly config: ContractMonitorConfig;
  /** Soroban RPC provider used to fetch contract events. */
  readonly soroban: SorobanRpcProvider;
  /** Sync service used to persist and resume cursor state. */
  readonly syncService: SyncService;
  /** Alert service used to evaluate matched contract events against rules. */
  readonly alertService: AlertService;
  /** Logger instance used for structured logging within the monitor. */
  readonly logger: pino.Logger;
  /** Default poll interval in ms, used when `config.pollIntervalMs` is not set. */
  readonly pollIntervalMs: number;
}

/**
 * Monitors a Soroban contract for emitted events.
 *
 * Cursor persistence ensures events are not re-processed after a restart.
 * The rollback guard in SyncService prevents accidental data loss.
 */
export class ContractMonitor {
  private readonly config: ContractMonitorConfig;
  private readonly soroban: SorobanRpcProvider;
  private readonly sync: SyncService;
  private readonly alerts: AlertService;
  private readonly log: pino.Logger;
  private readonly pollIntervalMs: number;

  private _running = false;
  private _timer: ReturnType<typeof setTimeout> | null = null;
  private _handler: ContractEventHandler | null = null;
  private _startLedger: number | null = null;

  constructor(options: ContractMonitorOptions) {
    this.config = options.config;
    this.soroban = options.soroban;
    this.sync = options.syncService;
    this.alerts = options.alertService;
    this.log = options.logger.child({
      component: 'ContractMonitor',
      contractId: options.config.contractId,
      monitorId: options.config.monitorId,
    });
    this.pollIntervalMs = options.config.pollIntervalMs ?? options.pollIntervalMs;
  }

  /**
   * Register a contract event handler.
   *
   * @param handler - Callback invoked with newly matched events on each poll cycle.
   */
  onEvents(handler: ContractEventHandler): this {
    this._handler = handler;
    return this;
  }

  /**
   * Start polling for contract events.
   *
   * Resolves the starting ledger in priority order: a persisted cursor from
   * a previous run, then `config.startLedger`, then the latest ledger minus one.
   *
   * @throws {PulseerSdkError} if the monitor is already running.
   */
  async start(): Promise<void> {
    if (this._running) {
      throw new PulseerSdkError(
        ErrorCode.MONITOR_ALREADY_RUNNING,
        `ContractMonitor "${this.config.monitorId}" is already running`,
      );
    }

    // Resolve starting ledger: config override > persisted cursor > latest - 1
    const state = this.sync.getState(this.config.monitorId);
    if (state?.cursor) {
      this._startLedger = state.cursor.ledgerSequence;
      this.log.info({ resumeFromLedger: this._startLedger }, 'Resuming from persisted cursor');
    } else if (this.config.startLedger) {
      this._startLedger = this.config.startLedger;
    } else {
      const latest = await this.soroban.getLatestLedger();
      this._startLedger = Math.max(1, latest.sequence - 1);
    }

    this._running = true;
    this.log.info({ contractId: this.config.contractId, startLedger: this._startLedger }, 'ContractMonitor started');
    await this._poll();
  }

  /** Gracefully stop the monitor. */
  stop(): void {
    this._running = false;
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    this.log.info('ContractMonitor stopped');
  }

  /** Returns true if the monitor is actively polling. */
  get isRunning(): boolean {
    return this._running;
  }

  private async _poll(): Promise<void> {
    if (!this._running || this._startLedger === null) return;

    try {
      await this._fetchAndProcess();
    } catch (err) {
      this.log.error({ err }, 'ContractMonitor poll error');
    }

    if (this._running) {
      this._timer = setTimeout(() => { void this._poll(); }, this.pollIntervalMs);
    }
  }

  private async _fetchAndProcess(): Promise<void> {
    if (this._startLedger === null) return;

    const { events: rawEvents, cursor: newCursorValue } = await this.soroban.getEvents({
      startLedger: this._startLedger,
      contractId: this.config.contractId,
      topicFilters: this.config.topicFilters,
      limit: 200,
    });

    const matched = filterContractEvents(
      rawEvents,
      this.config.contractId,
      this.config.topicFilters ?? [],
    );

    if (matched.length > 0) {
      // Advance cursor to the last event's ledger
      const lastEvent = matched[matched.length - 1];
      if (lastEvent && newCursorValue) {
        const newCursor: Cursor = {
          kind: 'event_sequence',
          value: newCursorValue,
          updatedAt: nowIso(),
          ledgerSequence: lastEvent.ledgerSequence,
        };
        await this.sync.advance({ monitorId: this.config.monitorId, newCursor });
        this._startLedger = lastEvent.ledgerSequence + 1;
      }

      await this.alerts.evaluateContractEvents(matched);

      if (this._handler) {
        await this._handler(matched);
      }

      this.log.debug({ count: matched.length }, 'ContractMonitor: events processed');
    }
  }
}
