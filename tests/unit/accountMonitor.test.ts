/**
 * @group unit
 * Tests for AccountMonitor: successful polling, cursor persistence, alert
 * wiring, empty-result handling, and per-account error isolation.
 *
 * AccountMonitor takes its collaborators (HorizonProvider, SyncService,
 * AlertService) as plain constructor options, so no `@stellar/stellar-sdk`
 * mocking is required — only `horizon.getAccountOperations` is faked here.
 * SyncService and AlertService are used as real, in-memory instances.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import pino from 'pino';
import { AccountMonitor } from '../../src/client/AccountMonitor.js';
import { SyncService } from '../../src/client/SyncService.js';
import { AlertService } from '../../src/client/AlertService.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';
import type { HorizonProvider } from '../../src/client/HorizonProvider.js';
import type { HorizonOperationEvent } from '../../src/models/event.js';
import type { AccountMonitorConfig } from '../../src/models/monitor.js';
import { FIXTURE_ACCOUNT_ID, FIXTURE_TX_HASH } from '../../src/mocks/fixtures.js';

const logger = pino({ level: 'silent' });

function makeOp(overrides: Partial<HorizonOperationEvent> = {}): HorizonOperationEvent {
  return {
    pagingToken: '1000-1',
    ledgerSequence: 1000,
    ledgerClosedAt: 1748779200,
    txHash: FIXTURE_TX_HASH,
    operationType: 'payment',
    sourceAccount: FIXTURE_ACCOUNT_ID,
    transactionSuccessful: true,
    fields: {},
    ...overrides,
  };
}

function makeHorizon(
  getAccountOperations: (accountId: string, cursor?: string) => Promise<HorizonOperationEvent[]>,
): HorizonProvider {
  return { getAccountOperations: vi.fn(getAccountOperations) } as unknown as HorizonProvider;
}

describe('AccountMonitor', () => {
  let sync: SyncService;
  let alerts: AlertService;
  let monitor: AccountMonitor | null;

  beforeEach(() => {
    sync = new SyncService({ logger });
    alerts = new AlertService({ logger });
    monitor = null;
  });

  afterEach(() => {
    // Safety net: clears any pending setTimeout even if a test forgets to stop().
    monitor?.stop();
  });

  function buildMonitor(
    accountIds: string[],
    horizon: HorizonProvider,
    configOverrides: Partial<AccountMonitorConfig> = {},
  ): AccountMonitor {
    const config: AccountMonitorConfig = {
      monitorId: 'acct-mon',
      accountIds,
      ...configOverrides,
    };
    const m = new AccountMonitor({
      config,
      horizon,
      syncService: sync,
      alertService: alerts,
      logger,
      pollIntervalMs: 60_000,
    });
    monitor = m;
    return m;
  }

  it('invokes the registered handler with the account id and operations on a successful poll', async () => {
    const ops = [makeOp({ pagingToken: '1000-1' }), makeOp({ pagingToken: '1000-2' })];
    const horizon = makeHorizon(async () => ops);
    const m = buildMonitor(['ACC1'], horizon);
    const handler = vi.fn();
    m.onOperations(handler);

    await m.start();
    m.stop();

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith('ACC1', ops);
  });

  it('returns `this` from onOperations to allow chaining', () => {
    const horizon = makeHorizon(async () => []);
    const m = buildMonitor(['ACC1'], horizon);
    expect(m.onOperations(vi.fn())).toBe(m);
  });

  it('throws PulseerSdkError with MONITOR_ALREADY_RUNNING when started twice', async () => {
    const horizon = makeHorizon(async () => []);
    const m = buildMonitor(['ACC1'], horizon);

    await m.start();
    const err = await m.start().catch((e: unknown) => e);
    m.stop();

    expect(err).toBeInstanceOf(PulseerSdkError);
    expect(err).toMatchObject({ code: ErrorCode.MONITOR_ALREADY_RUNNING });
  });

  it('tracks isRunning across the start/stop lifecycle', async () => {
    const horizon = makeHorizon(async () => []);
    const m = buildMonitor(['ACC1'], horizon);

    expect(m.isRunning).toBe(false);
    await m.start();
    expect(m.isRunning).toBe(true);
    m.stop();
    expect(m.isRunning).toBe(false);
  });

  it('persists a cursor keyed by "monitorId:accountId" after a poll with results', async () => {
    const ops = [
      makeOp({ pagingToken: '1000-1', ledgerSequence: 1000 }),
      makeOp({ pagingToken: '1000-2', ledgerSequence: 1001 }),
    ];
    const horizon = makeHorizon(async () => ops);
    const m = buildMonitor(['ACC1'], horizon);

    await m.start();
    m.stop();

    const state = sync.getState('acct-mon:ACC1');
    expect(state).not.toBeNull();
    expect(state?.cursor?.value).toBe('1000-2');
    expect(state?.cursor?.ledgerSequence).toBe(1001);
    expect(state?.cursor?.kind).toBe('paging_token');
  });

  it('passes the persisted cursor value into the next getAccountOperations call', async () => {
    await sync.advance({
      monitorId: 'acct-mon:ACC1',
      newCursor: {
        kind: 'paging_token',
        value: 'existing-cursor',
        updatedAt: '2025-01-01T00:00:00.000Z',
        ledgerSequence: 1999,
      },
    });

    const getAccountOperations = vi.fn(async () => [makeOp({ pagingToken: 'cursor-abc', ledgerSequence: 2000 })]);
    const horizon = { getAccountOperations } as unknown as HorizonProvider;
    const m = buildMonitor(['ACC1'], horizon);

    await m.start();
    m.stop();

    expect(getAccountOperations).toHaveBeenCalledWith('ACC1', 'existing-cursor');
  });

  it('does not call the handler or advance the cursor when the poll returns zero operations', async () => {
    const horizon = makeHorizon(async () => []);
    const m = buildMonitor(['ACC1'], horizon);
    const handler = vi.fn();
    m.onOperations(handler);

    await m.start();
    m.stop();

    expect(handler).not.toHaveBeenCalled();
    expect(sync.getState('acct-mon:ACC1')).toBeNull();
    expect(alerts.getAlerts()).toHaveLength(0);
  });

  it('continues polling the next account when one account throws', async () => {
    const goodOps = [makeOp({ pagingToken: 'good-1' })];
    const getAccountOperations = vi.fn(async (accountId: string) => {
      if (accountId === 'ACC-BAD') throw new Error('horizon unavailable');
      return goodOps;
    });
    const horizon = { getAccountOperations } as unknown as HorizonProvider;

    const m = buildMonitor(['ACC-BAD', 'ACC-GOOD'], horizon);
    const handler = vi.fn();
    m.onOperations(handler);

    await expect(m.start()).resolves.not.toThrow();
    m.stop();

    expect(getAccountOperations).toHaveBeenCalledWith('ACC-BAD', undefined);
    expect(getAccountOperations).toHaveBeenCalledWith('ACC-GOOD', undefined);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith('ACC-GOOD', goodOps);
  });

  it('does not crash when getAccountOperations rejects for the only configured account', async () => {
    const horizon = makeHorizon(async () => {
      throw new Error('network down');
    });
    const m = buildMonitor(['ACC1'], horizon);
    const handler = vi.fn();
    m.onOperations(handler);

    await expect(m.start()).resolves.not.toThrow();
    expect(m.isRunning).toBe(true);
    m.stop();

    expect(handler).not.toHaveBeenCalled();
  });

  it('builds an activity record and forwards it to AlertService.evaluateAccountActivity', async () => {
    const ops = [
      makeOp({ pagingToken: '1', ledgerSequence: 100, txHash: 'tx1', transactionSuccessful: true }),
      makeOp({ pagingToken: '2', ledgerSequence: 101, txHash: 'tx1', transactionSuccessful: true }),
      makeOp({ pagingToken: '3', ledgerSequence: 102, txHash: 'tx2', transactionSuccessful: false }),
    ];
    const horizon = makeHorizon(async () => ops);
    const spy = vi.spyOn(alerts, 'evaluateAccountActivity');
    const m = buildMonitor(['ACC1'], horizon);

    await m.start();
    m.stop();

    expect(spy).toHaveBeenCalledWith({
      accountId: 'ACC1',
      fromLedger: 100,
      toLedger: 102,
      operationCount: 3,
      transactionCount: 2,
      failedTransactionCount: 1,
    });
  });

  it('raises a HIGH_OP_COUNT alert when operation count exceeds the threshold', async () => {
    const ops = Array.from({ length: 51 }, (_, i) => makeOp({ pagingToken: `p${i}`, txHash: `tx${i}` }));
    const horizon = makeHorizon(async () => ops);
    const m = buildMonitor(['ACC1'], horizon);

    await m.start();
    m.stop();

    expect(alerts.getAlerts().some((a) => a.ruleCode === 'HIGH_OP_COUNT')).toBe(true);
  });

  it('polls multiple configured accounts independently, each with its own cursor', async () => {
    const opsByAccount: Record<string, HorizonOperationEvent[]> = {
      ACC1: [makeOp({ pagingToken: 'acc1-cursor', ledgerSequence: 500 })],
      ACC2: [makeOp({ pagingToken: 'acc2-cursor', ledgerSequence: 700 })],
    };
    const getAccountOperations = vi.fn(async (accountId: string) => opsByAccount[accountId] ?? []);
    const horizon = { getAccountOperations } as unknown as HorizonProvider;

    const m = buildMonitor(['ACC1', 'ACC2'], horizon);
    const handler = vi.fn();
    m.onOperations(handler);

    await m.start();
    m.stop();

    expect(handler).toHaveBeenCalledTimes(2);
    expect(sync.getState('acct-mon:ACC1')?.cursor?.value).toBe('acc1-cursor');
    expect(sync.getState('acct-mon:ACC2')?.cursor?.value).toBe('acc2-cursor');
  });
});
