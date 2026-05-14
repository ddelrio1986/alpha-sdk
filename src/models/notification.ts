/**
 * @module models/notification
 * @description Domain types for notification-ready payloads produced by the alert service.
 * These are hand-off objects — the SDK generates them; delivery is the consumer's responsibility.
 */

import type { RuleSeverity } from './rule.js';

/** The channel type this notification is intended for. */
export type NotificationChannel = 'webhook' | 'email' | 'slack' | 'pagerduty' | 'log';

/**
 * A notification-ready payload produced by the NotificationHandoffService.
 * Consumers forward this to their chosen delivery mechanism.
 */
export interface NotificationPayload {
  /** Unique notification ID (UUID v4). */
  readonly id: string;
  /** The source alert ID that triggered this notification. */
  readonly alertId: string;
  /** Rule code that fired. */
  readonly ruleCode: string;
  /** Alert severity. */
  readonly severity: RuleSeverity;
  /** Short title for notification subject lines. */
  readonly title: string;
  /** Full human-readable description. */
  readonly body: string;
  /** ISO-8601 timestamp of the underlying alert. */
  readonly alertedAt: string;
  /** Suggested delivery channels for this notification. */
  readonly channels: readonly NotificationChannel[];
  /** Structured JSON-serialisable data for machine consumption. */
  readonly data: Record<string, unknown>;
  /** Link to Stellar Explorer for the related entity, if applicable. */
  readonly explorerUrl: string | null;
}
