/**
 * @module client/HealthMonitor
 * @description Periodically checks Horizon and Soroban RPC freshness,
 * detecting stale ledgers and slow responses.
 */

import type { HorizonProvider } from './HorizonProvider.js';
import type { SorobanRpcProvider } from './SorobanRpcProvider.js';
import type {
  HealthReport,
  HealthCheckResult,
  HealthStatus,
} from '../models/health.js';
import { nowIso, ledgerAgeSeconds } from '../utils/time.js';
import type { HealthMonitorConfig } from '../models/monitor.js';
import type pino from 'pino';

/**
 * Callback invoked with the health report produced by each check cycle.
 *
 * @param report - The health report from the completed check cycle.
 */
export type HealthReportHandler = (report: HealthReport) => void | Promise<void>;

/** Configuration options for {@link HealthMonitor}. */
export interface HealthMonitorOptions {
  /** Monitor configuration (monitor ID, check interval). */
  readonly config: HealthMonitorConfig;
  /** Horizon provider used to check Horizon connectivity/freshness. */
  readonly horizon: HorizonProvider;
  /** Soroban RPC provider used to check Soroban RPC connectivity/freshness. */
  readonly soroban: SorobanRpcProvider;
  /** Maximum ledger age, in seconds, before Horizon is considered degraded. */
  readonly maxLedgerAgeSeconds: number;
  /** Logger instance used for structured logging within the monitor. */
  readonly logger: pino.Logger;
}

/**
 * Runs periodic health checks against both Horizon and Soroban RPC.
 * Emits a `HealthReport` after each check cycle.
 */
export class HealthMonitor {
  private readonly horizon: HorizonProvider;
  private readonly soroban: SorobanRpcProvider;
  private readonly maxLedgerAgeSeconds: number;
  private readonly log: pino.Logger;
  private readonly checkIntervalMs: number;

  private _running = false;
  private _timer: ReturnType<typeof setTimeout> | null = null;
  private _handler: HealthReportHandler | null = null;
  private _latestReport: HealthReport | null = null;

  constructor(options: HealthMonitorOptions) {
    this.horizon = options.horizon;
    this.soroban = options.soroban;
    this.maxLedgerAgeSeconds = options.maxLedgerAgeSeconds;
    this.log = options.logger.child({ component: 'HealthMonitor' });
    this.checkIntervalMs = options.config.checkIntervalMs ?? 30_000;
  }

  /**
   * Register a health report handler.
   *
   * @param handler - Callback invoked with the report produced by each check cycle.
   */
  onReport(handler: HealthReportHandler): this {
    this._handler = handler;
    return this;
  }

  /** Returns the most recent health report, or null if no check has run yet. */
  get latestReport(): HealthReport | null {
    return this._latestReport;
  }

  /** Start periodic health checks. */
  async start(): Promise<void> {
    this._running = true;
    this.log.info('HealthMonitor started');
    await this._runCheck();
  }

  /** Gracefully stop periodic health checks. */
  stop(): void {
    this._running = false;
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    this.log.info('HealthMonitor stopped');
  }

  /**
   * Run a single health check cycle immediately and return the report.
   *
   * @returns The full health report, aggregating Horizon and Soroban RPC check results.
   */
  async runOnce(): Promise<HealthReport> {
    const checks = await Promise.all([
      this._checkHorizon(),
      this._checkSoroban(),
    ]);

    const overallStatus = this._aggregateStatus(checks);
    const horizonCheck = checks[0];
    const latestLedgerSequence = horizonCheck?.detail?.['sequence'] as number | null ?? null;
    const latestLedgerClosedAt = horizonCheck?.detail?.['closedAt'] as number | null ?? null;
    const ageSeconds = latestLedgerClosedAt ? ledgerAgeSeconds(latestLedgerClosedAt) : null;

    const report: HealthReport = {
      overallStatus,
      checks,
      reportedAt: nowIso(),
      latestLedgerSequence,
      ledgerAgeSeconds: ageSeconds,
    };

    this._latestReport = report;
    return report;
  }

  private async _runCheck(): Promise<void> {
    if (!this._running) return;

    try {
      const report = await this.runOnce();
      this.log.info({ status: report.overallStatus }, 'Health check complete');
      if (this._handler) await this._handler(report);
    } catch (err) {
      this.log.error({ err }, 'HealthMonitor check cycle failed');
    }

    if (this._running) {
      this._timer = setTimeout(() => { void this._runCheck(); }, this.checkIntervalMs);
    }
  }

  private async _checkHorizon(): Promise<HealthCheckResult> {
    try {
      const result = await this.horizon.healthCheck();
      const age = ledgerAgeSeconds(result.latestLedgerClosedAt);
      const stale = age > this.maxLedgerAgeSeconds;

      return {
        component: 'horizon',
        status: stale ? 'degraded' : 'healthy',
        message: stale
          ? `Ledger is ${age}s old (threshold: ${this.maxLedgerAgeSeconds}s)`
          : `Horizon healthy — ledger ${result.sequence} (age: ${age}s)`,
        latencyMs: result.latencyMs,
        checkedAt: nowIso(),
        detail: { sequence: result.sequence, closedAt: result.latestLedgerClosedAt, ageSeconds: age },
      };
    } catch (err) {
      return {
        component: 'horizon',
        status: 'unhealthy',
        message: err instanceof Error ? err.message : 'Unknown Horizon error',
        latencyMs: 0,
        checkedAt: nowIso(),
      };
    }
  }

  private async _checkSoroban(): Promise<HealthCheckResult> {
    try {
      const result = await this.soroban.healthCheck();
      return {
        component: 'soroban-rpc',
        status: 'healthy',
        message: `Soroban RPC healthy — latest ledger ${result.latestLedger}`,
        latencyMs: result.latencyMs,
        checkedAt: nowIso(),
        detail: { latestLedger: result.latestLedger, protocolVersion: result.protocolVersion },
      };
    } catch (err) {
      return {
        component: 'soroban-rpc',
        status: 'unhealthy',
        message: err instanceof Error ? err.message : 'Unknown Soroban RPC error',
        latencyMs: 0,
        checkedAt: nowIso(),
      };
    }
  }

  private _aggregateStatus(checks: HealthCheckResult[]): HealthStatus {
    if (checks.some((c) => c.status === 'unhealthy')) return 'unhealthy';
    if (checks.some((c) => c.status === 'degraded')) return 'degraded';
    if (checks.some((c) => c.status === 'unknown')) return 'unknown';
    return 'healthy';
  }
}
