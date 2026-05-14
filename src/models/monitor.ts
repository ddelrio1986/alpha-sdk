/**
 * @module models/monitor
 * @description Domain types for monitor configuration and lifecycle.
 */

/** Lifecycle state of any monitor. */
export type MonitorStatus = 'idle' | 'running' | 'paused' | 'stopped' | 'error';

/** Common configuration shared by all monitor types. */
export interface BaseMonitorConfig {
  /** Unique identifier for this monitor instance. */
  readonly monitorId: string;
  /** Polling interval override (ms). Falls back to client-level default. */
  readonly pollIntervalMs?: number | undefined;
  /** Whether to persist cursor state across restarts. */
  readonly persistCursor?: boolean | undefined;
}

/** Account monitor configuration. */
export interface AccountMonitorConfig extends BaseMonitorConfig {
  /** Stellar account IDs to monitor. */
  readonly accountIds: readonly string[];
}

/** Contract monitor configuration. */
export interface ContractMonitorConfig extends BaseMonitorConfig {
  /** Soroban contract ID to monitor. */
  readonly contractId: string;
  /** Optional topic filter strings. */
  readonly topicFilters?: readonly string[] | undefined;
  /** Starting ledger for event fetching. Defaults to latest - 1. */
  readonly startLedger?: number | undefined;
}

/** Health monitor configuration. */
export interface HealthMonitorConfig extends BaseMonitorConfig {
  /** Interval at which to perform health checks (ms). Defaults to 30s. */
  readonly checkIntervalMs?: number | undefined;
}
