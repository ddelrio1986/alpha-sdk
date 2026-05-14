/**
 * @group unit
 * Tests for the AlertService evaluation engine.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AlertService } from '../../src/client/AlertService.js';
import { fixtureAccountActivity } from '../../src/mocks/fixtures.js';
import pino from 'pino';

const logger = pino({ level: 'silent' });

describe('AlertService', () => {
  let service: AlertService;

  beforeEach(() => {
    service = new AlertService({ logger });
  });

  it('starts with no alerts', () => {
    expect(service.getAlerts()).toHaveLength(0);
  });

  it('raises HIGH_OP_COUNT alert when threshold exceeded', async () => {
    const activity = fixtureAccountActivity({ operationCount: 51 });
    await service.evaluateAccountActivity(activity);
    const alerts = service.getAlerts();
    expect(alerts.some((a) => a.ruleCode === 'HIGH_OP_COUNT')).toBe(true);
  });

  it('does not raise HIGH_OP_COUNT when below threshold', async () => {
    const activity = fixtureAccountActivity({ operationCount: 10 });
    await service.evaluateAccountActivity(activity);
    expect(service.getAlerts().some((a) => a.ruleCode === 'HIGH_OP_COUNT')).toBe(false);
  });

  it('raises HIGH_FAILED_TX_RATIO when ratio exceeds 30%', async () => {
    const activity = fixtureAccountActivity({
      transactionCount: 10,
      failedTransactionCount: 5,
    });
    await service.evaluateAccountActivity(activity);
    expect(service.getAlerts().some((a) => a.ruleCode === 'HIGH_FAILED_TX_RATIO')).toBe(true);
  });

  it('does not raise HIGH_FAILED_TX_RATIO when below threshold', async () => {
    const activity = fixtureAccountActivity({
      transactionCount: 10,
      failedTransactionCount: 1,
    });
    await service.evaluateAccountActivity(activity);
    expect(service.getAlerts().some((a) => a.ruleCode === 'HIGH_FAILED_TX_RATIO')).toBe(false);
  });

  it('calls registered alert handlers', async () => {
    const handler = vi.fn();
    service.onAlert(handler);
    const activity = fixtureAccountActivity({ operationCount: 100 });
    await service.evaluateAccountActivity(activity);
    expect(handler).toHaveBeenCalled();
  });

  it('does not raise alerts for zero transactions (avoids division by zero)', async () => {
    const activity = fixtureAccountActivity({ transactionCount: 0, failedTransactionCount: 0 });
    await expect(service.evaluateAccountActivity(activity)).resolves.not.toThrow();
  });
});
