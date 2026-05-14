/**
 * @module models/health
 * @description Domain types for SDK and network health monitoring.
 */

/** Overall health status of a monitored component. */
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

/** Individual health check result for a single component. */
export interface HealthCheckResult {
  /** Name of the component being checked (e.g. "horizon", "soroban-rpc"). */
  readonly component: string;
  /** Observed health status. */
  readonly status: HealthStatus;
  /** Human-readable status message. */
  readonly message: string;
  /** Latency of the health check request in milliseconds. */
  readonly latencyMs: number;
  /** ISO-8601 timestamp when this check was performed. */
  readonly checkedAt: string;
  /** Optional structured detail data. */
  readonly detail?: Record<string, unknown> | undefined;
}

/** Aggregated health report across all monitored components. */
export interface HealthReport {
  /** Worst-case status across all components. */
  readonly overallStatus: HealthStatus;
  /** Per-component check results. */
  readonly checks: readonly HealthCheckResult[];
  /** ISO-8601 timestamp of this report. */
  readonly reportedAt: string;
  /** Latest known ledger sequence at time of report. */
  readonly latestLedgerSequence: number | null;
  /** Age of the latest ledger in seconds. */
  readonly ledgerAgeSeconds: number | null;
}
