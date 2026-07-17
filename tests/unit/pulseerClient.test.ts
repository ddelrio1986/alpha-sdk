/**
 * @group unit
 * Tests for PulseerClient: configuration validation, provider/service
 * initialisation, network config resolution, monitor factory methods,
 * custom alert rule wiring, and the checkHealth() convenience method.
 *
 * PulseerClient's constructor validates config and instantiates providers —
 * but constructing HorizonProvider/SorobanRpcProvider performs no network
 * I/O, so most of this suite just constructs the client directly. Only
 * checkHealth() needs the "swap the private `server` field" trick (same
 * pattern as tests/unit/horizonProvider.test.ts and
 * tests/unit/sorobanRpcProvider.test.ts) since PulseerClient builds its own
 * HorizonProvider/SorobanRpcProvider internally with no DI hook.
 */
import { describe, it, expect, vi } from 'vitest';
import pino from 'pino';
import { PulseerClient } from '../../src/client/PulseerClient.js';
import { HorizonProvider } from '../../src/client/HorizonProvider.js';
import { SorobanRpcProvider } from '../../src/client/SorobanRpcProvider.js';
import { AccountMonitor } from '../../src/client/AccountMonitor.js';
import { ContractMonitor } from '../../src/client/ContractMonitor.js';
import { EventMonitor } from '../../src/client/EventMonitor.js';
import { HealthMonitor } from '../../src/client/HealthMonitor.js';
import { SyncService } from '../../src/client/SyncService.js';
import { AlertService } from '../../src/client/AlertService.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';
import { NETWORK_PRESETS } from '../../src/config/networks.js';
import { fixtureAccountActivity } from '../../src/mocks/fixtures.js';
import type { RuleDefinition } from '../../src/models/rule.js';
import type { AccountActivityRecord } from '../../src/models/account.js';

const logger = pino({ level: 'silent' });

/** Builds a chainable fake matching Horizon's `.foo().bar().call()` builder pattern. */
function chainBuilder(result: unknown, opts: { reject?: boolean } = {}) {
  const builder: Record<string, ReturnType<typeof vi.fn>> = {};
  const chainMethods = ['order', 'limit', 'ledger', 'accountId', 'forAccount', 'includeFailed', 'cursor', 'transaction'];
  for (const m of chainMethods) {
    builder[m] = vi.fn(() => builder);
  }
  builder['call'] = opts.reject
    ? vi.fn(() => Promise.reject(result))
    : vi.fn(() => Promise.resolve(result));
  return builder;
}

function setHorizonServer(client: PulseerClient, server: Record<string, unknown>) {
  (client.horizon as unknown as { server: unknown }).server = server;
}

function setSorobanServer(client: PulseerClient, server: Record<string, unknown>) {
  (client.soroban as unknown as { server: unknown }).server = server;
}

describe('PulseerClient', () => {
  describe('construction', () => {
    it('succeeds with an explicit testnet config and exposes all core instances', () => {
      const client = new PulseerClient({ network: 'testnet' }, { logger });

      expect(client.horizon).toBeInstanceOf(HorizonProvider);
      expect(client.soroban).toBeInstanceOf(SorobanRpcProvider);
      expect(client.syncService).toBeInstanceOf(SyncService);
      expect(client.alertService).toBeInstanceOf(AlertService);
    });

    it('succeeds with an empty config object, defaulting network to testnet', () => {
      const client = new PulseerClient({}, { logger });

      expect(client.horizon).toBeInstanceOf(HorizonProvider);
      expect(client.soroban).toBeInstanceOf(SorobanRpcProvider);
      expect(client.syncService).toBeInstanceOf(SyncService);
      expect(client.alertService).toBeInstanceOf(AlertService);
      expect(client.networkConfig.network).toBe('testnet');
    });

    it('succeeds when constructed with no arguments at all (default logger path)', () => {
      // Uses logLevel: 'fatal' to avoid noisy stdout from the internally-created default logger.
      const client = new PulseerClient({ logLevel: 'fatal' });

      expect(client.horizon).toBeInstanceOf(HorizonProvider);
      expect(client.soroban).toBeInstanceOf(SorobanRpcProvider);
      expect(client.networkConfig.network).toBe('testnet');
    });

    it('throws PulseerSdkError with INVALID_CONFIG for an invalid horizonUrl', () => {
      expect(() => new PulseerClient({ horizonUrl: 'not-a-url' }, { logger })).toThrow(PulseerSdkError);

      try {
        new PulseerClient({ horizonUrl: 'not-a-url' }, { logger });
        expect.unreachable('constructor should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(PulseerSdkError);
        expect((err as PulseerSdkError).code).toBe(ErrorCode.INVALID_CONFIG);
      }
    });

    it('throws PulseerSdkError with INVALID_CONFIG for an invalid sorobanRpcUrl', () => {
      try {
        new PulseerClient({ sorobanRpcUrl: 'not-a-url' }, { logger });
        expect.unreachable('constructor should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(PulseerSdkError);
        expect((err as PulseerSdkError).code).toBe(ErrorCode.INVALID_CONFIG);
      }
    });

    it('throws PulseerSdkError with INVALID_CONFIG for an unknown network value', () => {
      try {
        new PulseerClient({ network: 'not-a-real-network' as never }, { logger });
        expect.unreachable('constructor should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(PulseerSdkError);
        expect((err as PulseerSdkError).code).toBe(ErrorCode.INVALID_CONFIG);
      }
    });

    it('accepts a custom logger and remains functional end to end', () => {
      const customLogger = pino({ level: 'silent' });
      expect(() => new PulseerClient({ network: 'testnet' }, { logger: customLogger })).not.toThrow();

      const client = new PulseerClient({ network: 'testnet' }, { logger: customLogger });
      expect(client.horizon).toBeInstanceOf(HorizonProvider);
      expect(client.soroban).toBeInstanceOf(SorobanRpcProvider);
    });
  });

  describe('networkConfig', () => {
    it('resolves mainnet preset URLs', () => {
      const client = new PulseerClient({ network: 'mainnet' }, { logger });
      expect(client.networkConfig).toEqual({
        network: 'mainnet',
        horizonUrl: NETWORK_PRESETS.mainnet.horizonUrl,
        sorobanRpcUrl: NETWORK_PRESETS.mainnet.sorobanRpcUrl,
      });
    });

    it('resolves testnet preset URLs', () => {
      const client = new PulseerClient({ network: 'testnet' }, { logger });
      expect(client.networkConfig).toEqual({
        network: 'testnet',
        horizonUrl: NETWORK_PRESETS.testnet.horizonUrl,
        sorobanRpcUrl: NETWORK_PRESETS.testnet.sorobanRpcUrl,
      });
    });

    it('resolves futurenet preset URLs', () => {
      const client = new PulseerClient({ network: 'futurenet' }, { logger });
      expect(client.networkConfig).toEqual({
        network: 'futurenet',
        horizonUrl: NETWORK_PRESETS.futurenet.horizonUrl,
        sorobanRpcUrl: NETWORK_PRESETS.futurenet.sorobanRpcUrl,
      });
    });

    it('reflects explicit horizonUrl/sorobanRpcUrl overrides instead of the preset', () => {
      const client = new PulseerClient({
        network: 'testnet',
        horizonUrl: 'https://custom-horizon.example.com',
        sorobanRpcUrl: 'https://custom-soroban.example.com',
      }, { logger });

      expect(client.networkConfig).toEqual({
        network: 'testnet',
        horizonUrl: 'https://custom-horizon.example.com',
        sorobanRpcUrl: 'https://custom-soroban.example.com',
      });
    });
  });

  describe('monitor factory methods', () => {
    it('accountMonitor() returns an AccountMonitor instance', () => {
      const client = new PulseerClient({ network: 'testnet' }, { logger });
      const monitor = client.accountMonitor({ monitorId: 'acct-mon', accountIds: ['GABC1234567890EXAMPLESTELLARACCOUNT00000000000000000000000'] });
      expect(monitor).toBeInstanceOf(AccountMonitor);
    });

    it('contractMonitor() returns a ContractMonitor instance', () => {
      const client = new PulseerClient({ network: 'testnet' }, { logger });
      const monitor = client.contractMonitor({ monitorId: 'contract-mon', contractId: 'CDEF1234567890EXAMPLESOROBANCONTRACT0000000000000000000000' });
      expect(monitor).toBeInstanceOf(ContractMonitor);
    });

    it('eventMonitor() returns an EventMonitor instance', () => {
      const client = new PulseerClient({ network: 'testnet' }, { logger });
      const monitor = client.eventMonitor({ monitorId: 'event-mon' });
      expect(monitor).toBeInstanceOf(EventMonitor);
    });

    it('healthMonitor() returns a HealthMonitor instance', () => {
      const client = new PulseerClient({ network: 'testnet' }, { logger });
      const monitor = client.healthMonitor({ monitorId: 'health-mon' });
      expect(monitor).toBeInstanceOf(HealthMonitor);
    });
  });

  describe('custom alert rules', () => {
    it('wires customAlertRules from constructor options into alertService', async () => {
      const customRule: RuleDefinition<AccountActivityRecord> = {
        code: 'CUSTOM_TEST_RULE',
        name: 'Custom test rule',
        defaultSeverity: 'critical',
        evaluate: (activity) =>
          activity.operationCount > 1_000
            ? {
                matched: true,
                ruleCode: 'CUSTOM_TEST_RULE',
                severity: 'critical',
                title: 'Custom rule fired',
                description: `Saw ${activity.operationCount} operations`,
                context: { operationCount: activity.operationCount },
              }
            : { matched: false },
      };

      const client = new PulseerClient(
        { network: 'testnet' },
        { logger, customAlertRules: [customRule] },
      );

      const activity = fixtureAccountActivity({ operationCount: 5_000 });
      await client.alertService.evaluateAccountActivity(activity);

      const alerts = client.alertService.getAlerts();
      expect(alerts.some((a) => a.ruleCode === 'CUSTOM_TEST_RULE')).toBe(true);
    });

    it('does not fire the custom rule when its condition is not met', async () => {
      const customRule: RuleDefinition<AccountActivityRecord> = {
        code: 'CUSTOM_TEST_RULE',
        name: 'Custom test rule',
        defaultSeverity: 'critical',
        evaluate: (activity) =>
          activity.operationCount > 1_000
            ? {
                matched: true,
                ruleCode: 'CUSTOM_TEST_RULE',
                severity: 'critical',
                title: 'Custom rule fired',
                description: 'unused',
                context: {},
              }
            : { matched: false },
      };

      const client = new PulseerClient(
        { network: 'testnet' },
        { logger, customAlertRules: [customRule] },
      );

      const activity = fixtureAccountActivity({ operationCount: 10 });
      await client.alertService.evaluateAccountActivity(activity);

      const alerts = client.alertService.getAlerts();
      expect(alerts.some((a) => a.ruleCode === 'CUSTOM_TEST_RULE')).toBe(false);
    });
  });

  describe('checkHealth', () => {
    it('returns a healthy HealthReport when both providers respond successfully', async () => {
      const client = new PulseerClient({ network: 'testnet' }, { logger });

      const ledgers = chainBuilder({
        records: [{
          sequence: 1000,
          hash: 'b'.repeat(64),
          prev_hash: 'c'.repeat(64),
          closed_at: new Date().toISOString(),
          transaction_count: 10,
          operation_count: 20,
          failed_transaction_count: 1,
          base_fee_in_stroops: 100,
          base_reserve_in_stroops: 5_000_000,
        }],
      });
      setHorizonServer(client, { ledgers: vi.fn(() => ledgers) });
      setSorobanServer(client, {
        getLatestLedger: vi.fn().mockResolvedValue({ sequence: 1000, closeTime: Math.floor(Date.now() / 1000) }),
        getNetwork: vi.fn().mockResolvedValue({ protocolVersion: 21 }),
      });

      const report = await client.checkHealth();

      expect(report.overallStatus).toBe('healthy');
      expect(report.checks).toHaveLength(2);
      expect(report.latestLedgerSequence).toBe(1000);
    });

    it('returns an unhealthy HealthReport when Horizon is unreachable', async () => {
      // maxRetries: 1 keeps this fast — HorizonProvider's retry backoff uses real timers.
      const client = new PulseerClient({ network: 'testnet', maxRetries: 1 }, { logger });

      const ledgers = chainBuilder(new Error('ECONNREFUSED'), { reject: true });
      setHorizonServer(client, { ledgers: vi.fn(() => ledgers) });
      setSorobanServer(client, {
        getLatestLedger: vi.fn().mockResolvedValue({ sequence: 1000, closeTime: Math.floor(Date.now() / 1000) }),
        getNetwork: vi.fn().mockResolvedValue({ protocolVersion: 21 }),
      });

      const report = await client.checkHealth();

      expect(report.overallStatus).toBe('unhealthy');
      expect(report.checks.find((c) => c.component === 'horizon')?.status).toBe('unhealthy');
    });
  });
});
