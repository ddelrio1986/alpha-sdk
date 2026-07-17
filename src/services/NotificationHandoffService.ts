/**
 * @module services/NotificationHandoffService
 * @description Produces notification-ready payloads from fired alerts.
 * Does NOT deliver notifications — that is always the consumer's responsibility.
 * This service is the hand-off boundary between the SDK and the host application.
 */

import type { Alert } from '../models/alert.js';
import type { NotificationPayload, NotificationChannel } from '../models/notification.js';
import { SEVERITY_SCORES } from '../models/rule.js';
import type pino from 'pino';
import { randomUUID } from 'crypto';

/** Configuration options for {@link NotificationHandoffService}. */
export interface NotificationHandoffOptions {
  /** Default channels for notification routing. */
  readonly defaultChannels?: readonly NotificationChannel[];
  /** Stellar Explorer base URL for building entity links. */
  readonly explorerBaseUrl?: string;
  /** Network for explorer links (used to build correct URLs). */
  readonly network?: string;
}

/**
 * Transforms `Alert` objects into structured `NotificationPayload` objects.
 * Consumers register a delivery handler and forward payloads to their
 * preferred notification infrastructure (webhooks, PagerDuty, Slack, etc.).
 */
export class NotificationHandoffService {
  private readonly log: pino.Logger;
  private readonly defaultChannels: readonly NotificationChannel[];
  private readonly explorerBaseUrl: string;

  /**
   * Constructs a new NotificationHandoffService instance.
   *
   * @param logger - Logger instance; a child logger scoped to this service is derived from it.
   * @param options - Optional default channels, explorer base URL, and network overrides.
   */
  constructor(logger: pino.Logger, options: NotificationHandoffOptions = {}) {
    this.log = logger.child({ service: 'NotificationHandoffService' });
    this.defaultChannels = options.defaultChannels ?? ['webhook', 'log'];
    this.explorerBaseUrl =
      options.explorerBaseUrl ??
      `https://stellar.expert/explorer/${options.network ?? 'testnet'}`;
  }

  /**
   * Convert an `Alert` to a `NotificationPayload`.
   *
   * @param alert - The fired alert to convert.
   * @returns A `NotificationPayload` ready for delivery by the host application.
   */
  toPayload(alert: Alert): NotificationPayload {
    const explorerUrl = alert.entityRef
      ? `${this.explorerBaseUrl}/account/${alert.entityRef}`
      : null;

    const payload: NotificationPayload = {
      id: randomUUID(),
      alertId: alert.id,
      ruleCode: alert.ruleCode,
      severity: alert.severity,
      title: alert.title,
      body: alert.description,
      alertedAt: alert.raisedAt,
      channels: this.defaultChannels,
      data: {
        ...alert.context,
        severity: alert.severity,
        severityScore: SEVERITY_SCORES[alert.severity],
        ledgerSequence: alert.ledgerSequence,
        entityRef: alert.entityRef,
      },
      explorerUrl,
    };

    this.log.debug(
      { alertId: alert.id, ruleCode: alert.ruleCode, channels: this.defaultChannels },
      'Notification payload created',
    );

    return payload;
  }

  /**
   * Convert multiple alerts to notification payloads.
   *
   * @param alerts - The fired alerts to convert.
   * @returns An array of `NotificationPayload` objects, one per input alert, in order.
   */
  toPayloads(alerts: readonly Alert[]): NotificationPayload[] {
    return alerts.map((a) => this.toPayload(a));
  }
}
