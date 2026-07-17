/**
 * @module client/EventMonitor
 * @description Generic Soroban event stream monitor.
 * A lower-level alternative to ContractMonitor for multi-contract or unfiltered streaming.
 */

import type { SorobanRpcProvider } from './SorobanRpcProvider.js';
import type { SorobanEvent } from '../models/event.js';
import { nowIso } from '../utils/time.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type pino from 'pino';

/** Configuration for a single {@link EventMonitor} instance. */
export interface EventMonitorConfig {
  /** Unique identifier for this monitor instance, used in logs. */
  readonly monitorId: string;
  /** Ledger sequence to start streaming from. Defaults to the latest ledger minus one. */
  readonly startLedger?: number | undefined;
  /** Poll interval in ms. Defaults to `EventMonitorOptions.defaultPollIntervalMs`. */
  readonly pollIntervalMs?: number | undefined;
  /** Optional list of contract IDs to include. Empty means all contracts. */
  readonly contractIds?: readonly string[] | undefined;
}

/**
 * Callback invoked once per poll cycle with newly observed events.
 *
 * @param events - Events matched since the last poll cycle.
 */
export type GenericEventHandler = (events: SorobanEvent[]) => void | Promise<void>;

/** Configuration options for {@link EventMonitor}. */
export interface EventMonitorOptions {
  /** Monitor configuration (monitor ID, start ledger, contract ID filter, poll interval override). */
  readonly config: EventMonitorConfig;
  /** Soroban RPC provider used to fetch events. */
  readonly soroban: SorobanRpcProvider;
  /** Logger instance used for structured logging within the monitor. */
  readonly logger: pino.Logger;
  /** Default poll interval in ms, used when `config.pollIntervalMs` is not set. */
  readonly defaultPollIntervalMs: number;
}

/**
 * Generic Soroban event stream monitor.
 * Does not apply business-level alerting — use ContractMonitor for that.
 */
export class EventMonitor {
  private readonly config: EventMonitorConfig;
  private readonly soroban: SorobanRpcProvider;
  private readonly log: pino.Logger;
  private readonly pollIntervalMs: number;

  private _running = false;
  private _currentLedger: number | null = null;
  private _timer: ReturnType<typeof setTimeout> | null = null;
  private _handler: GenericEventHandler | null = null;

  constructor(options: EventMonitorOptions) {
    this.config = options.config;
    this.soroban = options.soroban;
    this.log = options.logger.child({ component: 'EventMonitor', monitorId: options.config.monitorId });
    this.pollIntervalMs = options.config.pollIntervalMs ?? options.defaultPollIntervalMs;
  }

  /**
   * Register an event handler.
   *
   * @param handler - Callback invoked with newly observed events on each poll cycle.
   */
  onEvents(handler: GenericEventHandler): this {
    this._handler = handler;
    return this;
  }

  /**
   * Start polling for events.
   * Resolves the starting ledger from `config.startLedger`, or the latest ledger minus one.
   *
   * @throws {PulseerSdkError} if the monitor is already running.
   */
  async start(): Promise<void> {
    if (this._running) {
      throw new PulseerSdkError(ErrorCode.MONITOR_ALREADY_RUNNING, 'EventMonitor is already running');
    }

    if (this.config.startLedger) {
      this._currentLedger = this.config.startLedger;
    } else {
      const latest = await this.soroban.getLatestLedger();
      this._currentLedger = Math.max(1, latest.sequence - 1);
    }

    this._running = true;
    this.log.info({ startLedger: this._currentLedger }, 'EventMonitor started');
    await this._poll();
  }

  /** Gracefully stop the monitor. */
  stop(): void {
    this._running = false;
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    this.log.info('EventMonitor stopped');
  }

  /** Returns true if the monitor is actively polling. */
  get isRunning(): boolean { return this._running; }

  private async _poll(): Promise<void> {
    if (!this._running || this._currentLedger === null) return;

    try {
      const { events } = await this.soroban.getEvents({ startLedger: this._currentLedger, limit: 200 });
      const filtered = this.config.contractIds?.length
        ? events.filter((e) => this.config.contractIds!.includes(e.contractId))
        : events;

      if (filtered.length > 0) {
        const last = filtered[filtered.length - 1];
        if (last) this._currentLedger = last.ledgerSequence + 1;
        if (this._handler) await this._handler(filtered);
      }
    } catch (err) {
      this.log.error({ err }, 'EventMonitor poll error');
    }

    if (this._running) {
      this._timer = setTimeout(() => { void this._poll(); }, this.pollIntervalMs);
    }
  }
}
