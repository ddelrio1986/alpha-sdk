/**
 * @module client/AlertService
 * @description Alert evaluation orchestrator.
 * Runs configured rules against incoming activity and produces notification-ready payloads.
 * Does NOT deliver notifications — that is the consumer's responsibility.
 */

import type { Alert } from '../models/alert.js';
import type { NotificationPayload } from '../models/notification.js';
import type { AccountActivityRecord } from '../models/account.js';
import type { SorobanEvent } from '../models/event.js';
import type { RuleDefinition, RuleSeverity } from '../models/rule.js';
import { nowIso } from '../utils/time.js';
import { exceedsThreshold } from '../utils/amount.js';
import {
  THRESHOLD_HIGH_OP_COUNT,
  THRESHOLD_FAILED_TX_RATIO,
  THRESHOLD_LARGE_TRANSFER_STROOPS,
} from '../config/thresholds.js';
import type pino from 'pino';
import { randomUUID } from 'crypto';

/**
 * Callback invoked with each alert and its corresponding notification payload as they are raised.
 *
 * @param alert - The raised alert record.
 * @param notification - The notification-ready payload derived from the alert.
 */
export type AlertHandler = (alert: Alert, notification: NotificationPayload) => void | Promise<void>;

/** Configuration options for {@link AlertService}. */
export interface AlertServiceOptions {
  /** Logger instance used for structured logging within the service. */
  readonly logger: pino.Logger;
  /** Optional custom rules to add alongside built-in defaults. */
  readonly customRules?: readonly RuleDefinition<AccountActivityRecord>[] | undefined;
}

/**
 * Evaluates account activity and contract events against registered rules.
 * Produces `Alert` and `NotificationPayload` objects for matched conditions.
 */
export class AlertService {
  private readonly log: pino.Logger;
  private readonly alerts: Alert[] = [];
  private readonly handlers: AlertHandler[] = [];
  private readonly customRules: readonly RuleDefinition<AccountActivityRecord>[];

  constructor(options: AlertServiceOptions) {
    this.log = options.logger.child({ component: 'AlertService' });
    this.customRules = options.customRules ?? [];
  }

  /** Register a handler to receive alerts as they are raised. */
  onAlert(handler: AlertHandler): this {
    this.handlers.push(handler);
    return this;
  }

  /** Return all raised alerts in this session. */
  getAlerts(): readonly Alert[] {
    return this.alerts;
  }

  /**
   * Evaluate an account activity record against built-in and custom rules.
   * Built-in rules check for high operation counts and elevated failed-transaction ratios;
   * any configured custom rules are evaluated afterward.
   *
   * @param activity - The account activity record to evaluate.
   * @returns A promise that resolves once all matched rules have raised their alerts.
   */
  async evaluateAccountActivity(activity: AccountActivityRecord): Promise<void> {
    // Built-in rule: high operation count
    if (activity.operationCount > THRESHOLD_HIGH_OP_COUNT) {
      await this._raise(
        'HIGH_OP_COUNT',
        'high',
        `High operation volume detected`,
        `Account ${activity.accountId} recorded ${activity.operationCount} operations in ledger range ${activity.fromLedger}–${activity.toLedger}.`,
        { accountId: activity.accountId, operationCount: activity.operationCount },
        activity.accountId,
        activity.toLedger,
      );
    }

    // Built-in rule: high failed transaction ratio
    if (activity.transactionCount > 0) {
      const failedRatio = activity.failedTransactionCount / activity.transactionCount;
      if (failedRatio >= THRESHOLD_FAILED_TX_RATIO) {
        await this._raise(
          'HIGH_FAILED_TX_RATIO',
          'medium',
          `Elevated failed transaction ratio`,
          `Account ${activity.accountId} has a ${(failedRatio * 100).toFixed(1)}% failed transaction rate (${activity.failedTransactionCount}/${activity.transactionCount}).`,
          { accountId: activity.accountId, failedRatio, failedCount: activity.failedTransactionCount },
          activity.accountId,
          activity.toLedger,
        );
      }
    }

    // Evaluate custom rules
    for (const rule of this.customRules) {
      const result = rule.evaluate(activity);
      if (result.matched) {
        await this._raise(
          result.ruleCode,
          result.severity,
          result.title,
          result.description,
          result.context,
          activity.accountId,
          activity.toLedger,
        );
      }
    }
  }

  /**
   * Evaluate incoming contract events against contract-level rules.
   * The built-in rule flags an "event burst" when more than 50 events are observed
   * in a single poll cycle.
   *
   * @param events - The contract events to evaluate.
   * @returns A promise that resolves once all matched rules have raised their alerts.
   */
  async evaluateContractEvents(events: SorobanEvent[]): Promise<void> {
    if (events.length === 0) return;

    // Built-in rule: high event burst
    if (events.length > 50) {
      const first = events[0];
      await this._raise(
        'CONTRACT_EVENT_BURST',
        'low',
        `Contract event burst detected`,
        `Contract ${events[0]?.contractId ?? 'unknown'} emitted ${events.length} events in a single poll cycle.`,
        { contractId: events[0]?.contractId, eventCount: events.length },
        events[0]?.contractId ?? null,
        first?.ledgerSequence ?? null,
      );
    }
  }

  private async _raise(
    ruleCode: string,
    severity: RuleSeverity,
    title: string,
    description: string,
    context: Record<string, unknown>,
    entityRef: string | null,
    ledgerSequence: number | null,
  ): Promise<void> {
    const now = nowIso();
    const alertId = randomUUID();

    const alert: Alert = {
      id: alertId,
      ruleCode,
      title,
      description,
      severity,
      status: 'open',
      raisedAt: now,
      updatedAt: null,
      context,
      entityRef,
      ledgerSequence,
    };

    const notification: NotificationPayload = {
      id: randomUUID(),
      alertId,
      ruleCode,
      severity,
      title,
      body: description,
      alertedAt: now,
      channels: ['webhook', 'log'],
      data: { ...context, ledgerSequence, entityRef },
      explorerUrl: entityRef
        ? `https://stellar.expert/explorer/testnet/account/${entityRef}`
        : null,
    };

    this.alerts.push(alert);
    this.log.warn({ ruleCode, severity, entityRef, ledgerSequence }, title);

    for (const handler of this.handlers) {
      await handler(alert, notification);
    }
  }
}
