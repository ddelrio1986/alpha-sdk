/**
 * @group unit
 * Tests for the NotificationHandoffService payload transformation.
 */
import { describe, it, expect } from 'vitest';
import { NotificationHandoffService } from '../../src/services/NotificationHandoffService.js';
import { fixtureAlert } from '../../src/mocks/fixtures.js';
import pino from 'pino';

const logger = pino({ level: 'silent' });

describe('NotificationHandoffService', () => {
  it('converts an Alert to a NotificationPayload', () => {
    const service = new NotificationHandoffService(logger, { network: 'testnet' });
    const alert = fixtureAlert();
    const payload = service.toPayload(alert);

    expect(payload.alertId).toBe(alert.id);
    expect(payload.ruleCode).toBe(alert.ruleCode);
    expect(payload.severity).toBe(alert.severity);
    expect(payload.title).toBe(alert.title);
    expect(payload.body).toBe(alert.description);
    expect(payload.channels).toContain('webhook');
  });

  it('generates an explorerUrl when entityRef is set', () => {
    const service = new NotificationHandoffService(logger, { network: 'testnet' });
    const alert = fixtureAlert({ entityRef: 'GABC123' });
    const payload = service.toPayload(alert);
    expect(payload.explorerUrl).toContain('GABC123');
  });

  it('sets explorerUrl to null when entityRef is null', () => {
    const service = new NotificationHandoffService(logger);
    const alert = fixtureAlert({ entityRef: null });
    const payload = service.toPayload(alert);
    expect(payload.explorerUrl).toBeNull();
  });

  it('toPayloads converts multiple alerts', () => {
    const service = new NotificationHandoffService(logger);
    const alerts = [fixtureAlert(), fixtureAlert({ id: 'alert-2', ruleCode: 'OTHER' })];
    const payloads = service.toPayloads(alerts);
    expect(payloads).toHaveLength(2);
    expect(payloads[1]?.ruleCode).toBe('OTHER');
  });

  it('uses custom channels when specified', () => {
    const service = new NotificationHandoffService(logger, {
      defaultChannels: ['slack', 'pagerduty'],
    });
    const payload = service.toPayload(fixtureAlert());
    expect(payload.channels).toContain('slack');
    expect(payload.channels).toContain('pagerduty');
  });
});
