/**
 * @module services/LedgerHealthService
 * @description Queries and assesses ledger freshness from both Horizon and Soroban RPC.
 */

import type { HorizonProvider } from '../client/HorizonProvider.js';
import type { SorobanRpcProvider } from '../client/SorobanRpcProvider.js';
import type { HealthReport, HealthStatus } from '../models/health.js';
import type { LedgerHeader } from '../models/ledger.js';
import type { Result } from '../utils/result.js';
import { ok, err } from '../utils/result.js';
import { ledgerAgeSeconds, nowIso } from '../utils/time.js';
import { DEFAULT_MAX_LEDGER_AGE_SECONDS } from '../config/defaults.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type pino from 'pino';

/** Configuration options for {@link LedgerHealthService}. */
export interface LedgerHealthOptions {
  /** Maximum age, in seconds, before the latest ledger is considered degraded. */
  readonly maxLedgerAgeSeconds?: number;
}

/**
 * Provides on-demand ledger health assessment.
 */
export class LedgerHealthService {
  private readonly horizon: HorizonProvider;
  private readonly soroban: SorobanRpcProvider;
  private readonly log: pino.Logger;
  private readonly maxLedgerAgeSeconds: number;

  /**
   * Constructs a new LedgerHealthService instance.
   *
   * @param horizon - Horizon REST API provider used to check Horizon ledger freshness.
   * @param soroban - Soroban JSON-RPC provider used to check Soroban RPC ledger freshness.
   * @param logger - Logger instance; a child logger scoped to this service is derived from it.
   * @param options - Optional freshness threshold overrides.
   */
  constructor(
    horizon: HorizonProvider,
    soroban: SorobanRpcProvider,
    logger: pino.Logger,
    options: LedgerHealthOptions = {},
  ) {
    this.horizon = horizon;
    this.soroban = soroban;
    this.log = logger.child({ service: 'LedgerHealthService' });
    this.maxLedgerAgeSeconds = options.maxLedgerAgeSeconds ?? DEFAULT_MAX_LEDGER_AGE_SECONDS;
  }

  /**
   * Fetch the latest ledger and assess its freshness.
   * Horizon and Soroban checks are run via `Promise.allSettled`, so a failure in
   * either check is captured as an `unhealthy` component status rather than
   * rejecting — this method never throws.
   *
   * @returns A `Result` containing the combined `HealthReport` (overall status,
   * per-component checks, and latest ledger info).
   */
  async assessHealth(): Promise<Result<HealthReport>> {
    try {
      const [horizonCheck, sorobanCheck] = await Promise.allSettled([
        this.horizon.healthCheck(),
        this.soroban.healthCheck(),
      ]);

      const checks = [];
      let latestLedgerSequence: number | null = null;
      let latestLedgerClosedAt: number | null = null;

      if (horizonCheck.status === 'fulfilled') {
        const h = horizonCheck.value;
        latestLedgerSequence = h.sequence;
        latestLedgerClosedAt = h.latestLedgerClosedAt;
        const age = ledgerAgeSeconds(h.latestLedgerClosedAt);
        checks.push({
          component: 'horizon',
          status: (age > this.maxLedgerAgeSeconds ? 'degraded' : 'healthy') as HealthStatus,
          message: `Horizon ledger ${h.sequence} — age ${age}s`,
          latencyMs: h.latencyMs,
          checkedAt: nowIso(),
          detail: { sequence: h.sequence, ageSeconds: age },
        });
      } else {
        checks.push({
          component: 'horizon',
          status: 'unhealthy' as const,
          message: String(horizonCheck.reason),
          latencyMs: 0,
          checkedAt: nowIso(),
        });
      }

      if (sorobanCheck.status === 'fulfilled') {
        const s = sorobanCheck.value;
        checks.push({
          component: 'soroban-rpc',
          status: 'healthy' as const,
          message: `Soroban RPC ledger ${s.latestLedger}`,
          latencyMs: s.latencyMs,
          checkedAt: nowIso(),
          detail: { latestLedger: s.latestLedger },
        });
      } else {
        checks.push({
          component: 'soroban-rpc',
          status: 'unhealthy' as const,
          message: String(sorobanCheck.reason),
          latencyMs: 0,
          checkedAt: nowIso(),
        });
      }

      const anyUnhealthy = checks.some((c) => c.status === 'unhealthy');
      const anyDegraded = checks.some((c) => c.status === 'degraded');
      const overallStatus = anyUnhealthy ? 'unhealthy' : anyDegraded ? 'degraded' : 'healthy';

      const ageSeconds = latestLedgerClosedAt ? ledgerAgeSeconds(latestLedgerClosedAt) : null;

      return ok({
        overallStatus,
        checks,
        reportedAt: nowIso(),
        latestLedgerSequence,
        ledgerAgeSeconds: ageSeconds,
      });
    } catch (e) {
      return err(new PulseerSdkError(ErrorCode.INTERNAL_ERROR, 'LedgerHealthService.assessHealth failed', {}, e));
    }
  }

  /**
   * Returns true if the current ledger is within the freshness threshold.
   *
   * @returns `true` if the overall health status is not `unhealthy`; `false`
   * otherwise, including when the underlying health assessment fails.
   */
  async isFresh(): Promise<boolean> {
    const result = await this.assessHealth();
    if (!result.ok) return false;
    return result.value.overallStatus !== 'unhealthy';
  }
}
