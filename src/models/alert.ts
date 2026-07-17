/**
 * @module models/alert
 * @description Domain types for the alert evaluation pipeline.
 */

import type { RuleSeverity } from './rule.js';

/** Unique alert identifier. */
export type AlertId = string;

/** Alert lifecycle state. */
export type AlertStatus = 'open' | 'acknowledged' | 'resolved';

/**
 * A fully-evaluated alert produced by the rule engine.
 * Alerts are immutable value objects — updates create new records.
 */
export interface Alert {
  /** Stable, unique alert ID (UUID v4). */
  readonly id: AlertId;
  /** Code identifying which rule fired. */
  readonly ruleCode: string;
  /** Human-readable title summarising the alert condition. */
  readonly title: string;
  /** Detailed description of what was observed. */
  readonly description: string;
  /** Alert severity level. */
  readonly severity: RuleSeverity;
  /** Current lifecycle status. */
  readonly status: AlertStatus;
  /** ISO-8601 timestamp when the alert was first raised. */
  readonly raisedAt: string;
  /** ISO-8601 timestamp of last status change, if any. */
  readonly updatedAt: string | null;
  /** Arbitrary structured context attached by the rule. */
  readonly context: Record<string, unknown>;
  /** Stellar entity the alert relates to (account ID, contract ID, tx hash, etc.). */
  readonly entityRef: string | null;
  /** Ledger sequence at which the condition was detected. */
  readonly ledgerSequence: number | null;
}

/** A lightweight alert summary used in list views. */
export interface AlertSummary {
  /** Stable, unique alert ID (UUID v4). */
  readonly id: AlertId;
  /** Code identifying which rule fired. */
  readonly ruleCode: string;
  /** Human-readable title summarising the alert condition. */
  readonly title: string;
  /** Alert severity level. */
  readonly severity: RuleSeverity;
  /** Current lifecycle status. */
  readonly status: AlertStatus;
  /** ISO-8601 timestamp when the alert was first raised. */
  readonly raisedAt: string;
}
