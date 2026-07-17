/**
 * @group unit
 * Tests for ContractMonitor: start-ledger resolution, event fetching,
 * topic/contract-id filtering (via the real `filterContractEvents`),
 * cursor persistence, alert wiring, and error handling.
 *
 * ContractMonitor takes SorobanRpcProvider/SyncService/AlertService as plain
 * constructor options, so no `@stellar/stellar-sdk` mocking is required —
 * only `soroban.getLatestLedger`/`soroban.getEvents` are faked here.
 *
 * IMPORTANT: `_fetchAndProcess` re-parses whatever `soroban.getEvents()`
 * returns through `filterContractEvents` -> `parseSorobanEvent`, which
 * expects the *raw* Soroban RPC event shape (`ledger`, `topic`,
 * `ledgerClosedAt` as an ISO string) rather than an already-normalised
 * `SorobanEvent` (`ledgerSequence`, `topics`). The fake `getEvents` below
 * therefore returns raw-shaped records, matching the fixture used in
 * sorobanRpcProvider.test.ts and SorobanRpcProvider's own real usage.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import pino from 'pino';
import { ContractMonitor } from '../../src/client/ContractMonitor.js';
import { SyncService } from '../../src/client/SyncService.js';
import { AlertService } from '../../src/client/AlertService.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';
import type { SorobanRpcProvider } from '../../src/client/SorobanRpcProvider.js';
import type { ContractMonitorConfig } from '../../src/models/monitor.js';
import { FIXTURE_CONTRACT_ID, FIXTURE_TX_HASH, FIXTURE_TIMESTAMP_ISO } from '../../src/mocks/fixtures.js';

const logger = pino({ level: 'silent' });

interface RawSorobanEventFixture {
  id: string;
  type: string;
  ledger: number;
  ledgerClosedAt: string;
  contractId: string;
  txHash: string;
  topic: string[];
  value: unknown;
}

function makeRawEvent(overrides: Partial<RawSorobanEventFixture> = {}): RawSorobanEventFixture {
  return {
    id: '1000-0-0',
    type: 'contract',
    ledger: 1000,
    ledgerClosedAt: FIXTURE_TIMESTAMP_ISO,
    contractId: FIXTURE_CONTRACT_ID,
    txHash: FIXTURE_TX_HASH,
    topic: ['transfer', 'GABC'],
    value: { amount: '1000000000' },
    ...overrides,
  };
}

function makeSoroban(opts: {
  getLatestLedger?: () => Promise<{ sequence: number; closeTime: number }>;
  getEvents?: () => Promise<{ events: unknown[]; cursor: string | null }>;
}): SorobanRpcProvider {
  return {
    getLatestLedger: vi.fn(opts.getLatestLedger ?? (async () => ({ sequence: 5000, closeTime: 0 }))),
    getEvents: vi.fn(opts.getEvents ?? (async () => ({ events: [], cursor: null }))),
  } as unknown as SorobanRpcProvider;
}

describe('ContractMonitor', () => {
  let sync: SyncService;
  let alerts: AlertService;
  let monitor: ContractMonitor | null;

  beforeEach(() => {
    sync = new SyncService({ logger });
    alerts = new AlertService({ logger });
    monitor = null;
  });

  afterEach(() => {
    monitor?.stop();
  });

  function buildMonitor(
    soroban: SorobanRpcProvider,
    configOverrides: Partial<ContractMonitorConfig> = {},
  ): ContractMonitor {
    const config: ContractMonitorConfig = {
      monitorId: 'contract-mon',
      contractId: FIXTURE_CONTRACT_ID,
      ...configOverrides,
    };
    const m = new ContractMonitor({
      config,
      soroban,
      syncService: sync,
      alertService: alerts,
      logger,
      pollIntervalMs: 60_000,
    });
    monitor = m;
    return m;
  }

  it('returns `this` from onEvents to allow chaining', () => {
    const soroban = makeSoroban({});
    const m = buildMonitor(soroban, { startLedger: 100 });
    expect(m.onEvents(vi.fn())).toBe(m);
  });

  it('throws PulseerSdkError with MONITOR_ALREADY_RUNNING when started twice', async () => {
    const soroban = makeSoroban({});
    const m = buildMonitor(soroban, { startLedger: 100 });

    await m.start();
    const err = await m.start().catch((e: unknown) => e);
    m.stop();

    expect(err).toBeInstanceOf(PulseerSdkError);
    expect(err).toMatchObject({ code: ErrorCode.MONITOR_ALREADY_RUNNING });
  });

  it('tracks isRunning across the start/stop lifecycle', async () => {
    const soroban = makeSoroban({});
    const m = buildMonitor(soroban, { startLedger: 100 });

    expect(m.isRunning).toBe(false);
    await m.start();
    expect(m.isRunning).toBe(true);
    m.stop();
    expect(m.isRunning).toBe(false);
  });

  describe('start-ledger resolution', () => {
    it('resumes from a persisted cursor when syncService already has state for the monitor', async () => {
      await sync.advance({
        monitorId: 'contract-mon',
        newCursor: {
          kind: 'event_sequence',
          value: 'evt-cursor',
          updatedAt: '2025-01-01T00:00:00.000Z',
          ledgerSequence: 4242,
        },
      });
      const soroban = makeSoroban({});
      const m = buildMonitor(soroban, { startLedger: 100 }); // should be ignored in favor of the cursor

      await m.start();
      m.stop();

      expect(soroban.getLatestLedger).not.toHaveBeenCalled();
      expect(soroban.getEvents).toHaveBeenCalledWith(
        expect.objectContaining({ startLedger: 4242 }),
      );
    });

    it('uses config.startLedger when no persisted cursor exists', async () => {
      const soroban = makeSoroban({});
      const m = buildMonitor(soroban, { startLedger: 7000 });

      await m.start();
      m.stop();

      expect(soroban.getLatestLedger).not.toHaveBeenCalled();
      expect(soroban.getEvents).toHaveBeenCalledWith(
        expect.objectContaining({ startLedger: 7000 }),
      );
    });

    it('falls back to getLatestLedger() - 1 when neither a persisted cursor nor config.startLedger exist', async () => {
      const soroban = makeSoroban({ getLatestLedger: async () => ({ sequence: 8000, closeTime: 0 }) });
      const m = buildMonitor(soroban, {});

      await m.start();
      m.stop();

      expect(soroban.getLatestLedger).toHaveBeenCalledTimes(1);
      expect(soroban.getEvents).toHaveBeenCalledWith(
        expect.objectContaining({ startLedger: 7999 }),
      );
    });

    it('clamps the fallback start ledger to a minimum of 1', async () => {
      const soroban = makeSoroban({ getLatestLedger: async () => ({ sequence: 1, closeTime: 0 }) });
      const m = buildMonitor(soroban, {});

      await m.start();
      m.stop();

      expect(soroban.getEvents).toHaveBeenCalledWith(expect.objectContaining({ startLedger: 1 }));
    });
  });

  it('calls soroban.getEvents with the resolved startLedger, contractId, topicFilters, and a limit of 200', async () => {
    const soroban = makeSoroban({});
    const m = buildMonitor(soroban, { startLedger: 4242, topicFilters: ['transfer'] });

    await m.start();
    m.stop();

    expect(soroban.getEvents).toHaveBeenCalledWith({
      startLedger: 4242,
      contractId: FIXTURE_CONTRACT_ID,
      topicFilters: ['transfer'],
      limit: 200,
    });
  });

  it('invokes the registered handler with matched events and advances the cursor after a successful poll', async () => {
    const raw = [makeRawEvent({ id: '1000-0-0', ledger: 1000 }), makeRawEvent({ id: '1001-0-1', ledger: 1001 })];
    const soroban = makeSoroban({ getEvents: async () => ({ events: raw, cursor: 'next-cursor' }) });
    const m = buildMonitor(soroban, { startLedger: 999 });
    const handler = vi.fn();
    m.onEvents(handler);

    await m.start();
    m.stop();

    expect(handler).toHaveBeenCalledTimes(1);
    const passed = handler.mock.calls[0]?.[0] as Array<{ contractId: string; ledgerSequence: number }>;
    expect(passed).toHaveLength(2);
    expect(passed[0]).toMatchObject({ contractId: FIXTURE_CONTRACT_ID, ledgerSequence: 1000 });

    const state = sync.getState('contract-mon');
    expect(state?.cursor?.value).toBe('next-cursor');
    expect(state?.cursor?.ledgerSequence).toBe(1001);
    expect(state?.cursor?.kind).toBe('event_sequence');
  });

  it('filters out events that do not match all configured topic filters', async () => {
    const raw = [
      makeRawEvent({ id: '1000-0-0', ledger: 1000, topic: ['transfer', 'GABC'] }),
      makeRawEvent({ id: '1000-0-1', ledger: 1000, topic: ['mint', 'GABC'] }),
    ];
    const soroban = makeSoroban({ getEvents: async () => ({ events: raw, cursor: 'c1' }) });
    const m = buildMonitor(soroban, { startLedger: 999, topicFilters: ['transfer'] });
    const handler = vi.fn();
    m.onEvents(handler);

    await m.start();
    m.stop();

    expect(handler).toHaveBeenCalledTimes(1);
    const passed = handler.mock.calls[0]?.[0] as Array<{ topics: readonly string[] }>;
    expect(passed).toHaveLength(1);
    expect(passed[0]?.topics).toContain('transfer');
  });

  it('filters out raw events that belong to a different contract', async () => {
    const raw = [
      makeRawEvent({ id: '1000-0-0', ledger: 1000, contractId: FIXTURE_CONTRACT_ID }),
      makeRawEvent({ id: '1000-0-1', ledger: 1000, contractId: 'C-OTHER-CONTRACT-ID' }),
    ];
    const soroban = makeSoroban({ getEvents: async () => ({ events: raw, cursor: 'c1' }) });
    const m = buildMonitor(soroban, { startLedger: 999 });
    const handler = vi.fn();
    m.onEvents(handler);

    await m.start();
    m.stop();

    const passed = handler.mock.calls[0]?.[0] as Array<{ contractId: string }>;
    expect(passed).toHaveLength(1);
    expect(passed[0]?.contractId).toBe(FIXTURE_CONTRACT_ID);
  });

  it('does not call the handler or advance the cursor when zero events are returned', async () => {
    const soroban = makeSoroban({ getEvents: async () => ({ events: [], cursor: null }) });
    const m = buildMonitor(soroban, { startLedger: 999 });
    const handler = vi.fn();
    m.onEvents(handler);

    await m.start();
    m.stop();

    expect(handler).not.toHaveBeenCalled();
    expect(sync.getState('contract-mon')).toBeNull();
  });

  it('does not call the handler or advance the cursor when all events are filtered out', async () => {
    const raw = [makeRawEvent({ id: '1000-0-0', ledger: 1000, contractId: 'C-OTHER' })];
    const soroban = makeSoroban({ getEvents: async () => ({ events: raw, cursor: 'c1' }) });
    const m = buildMonitor(soroban, { startLedger: 999 });
    const handler = vi.fn();
    m.onEvents(handler);

    await m.start();
    m.stop();

    expect(handler).not.toHaveBeenCalled();
    expect(sync.getState('contract-mon')).toBeNull();
  });

  it('forwards matched events to AlertService.evaluateContractEvents', async () => {
    const raw = [makeRawEvent({ id: '1000-0-0', ledger: 1000 })];
    const soroban = makeSoroban({ getEvents: async () => ({ events: raw, cursor: 'c1' }) });
    const spy = vi.spyOn(alerts, 'evaluateContractEvents');
    const m = buildMonitor(soroban, { startLedger: 999 });

    await m.start();
    m.stop();

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toHaveLength(1);
  });

  it('KNOWN BUG: silently drops events when soroban.getEvents returns already-parsed SorobanEvent objects (the real SorobanRpcProvider.getEvents() shape)', async () => {
    // SorobanRpcProvider.getEvents() maps raw RPC records through parseSorobanEvent
    // before returning, so its real return shape is SorobanEvent[] (ledgerSequence,
    // topics), not the raw RPC shape (ledger, topic) that parseSorobanEvent expects.
    // ContractMonitor re-parses this already-parsed data via filterContractEvents ->
    // parseSorobanEvent, which throws PARSE_ERROR because `.ledger` is undefined on
    // an already-parsed event. That throw is swallowed by _poll()'s try/catch, so the
    // monitor doesn't crash — it just silently processes zero events, every cycle,
    // whenever the RPC actually has events to deliver. This test pins that behavior
    // down; it should start failing (in a good way) once the double-parse is fixed.
    const alreadyParsedEvents = [
      {
        id: '1000-0-0',
        contractId: FIXTURE_CONTRACT_ID,
        ledgerSequence: 1000,
        ledgerClosedAt: 1748779200,
        txHash: FIXTURE_TX_HASH,
        type: 'contract',
        topics: ['transfer', 'GABC'],
        value: '{"amount":"1000000000"}',
        eventIndex: 0,
      },
    ];
    const soroban = makeSoroban({ getEvents: async () => ({ events: alreadyParsedEvents, cursor: 'next-cursor' }) });
    const m = buildMonitor(soroban, { startLedger: 999 });
    const handler = vi.fn();
    m.onEvents(handler);

    await expect(m.start()).resolves.not.toThrow();
    m.stop();

    expect(handler).not.toHaveBeenCalled();
    expect(sync.getState('contract-mon')).toBeNull();
  });

  it('does not crash when soroban.getEvents rejects, and keeps running', async () => {
    const soroban = makeSoroban({
      getEvents: async () => {
        throw new Error('rpc down');
      },
    });
    const m = buildMonitor(soroban, { startLedger: 999 });
    const handler = vi.fn();
    m.onEvents(handler);

    await expect(m.start()).resolves.not.toThrow();
    expect(m.isRunning).toBe(true);
    m.stop();

    expect(handler).not.toHaveBeenCalled();
  });
});
