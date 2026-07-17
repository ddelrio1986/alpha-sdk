/**
 * @group unit
 * Tests for EventMonitor: start-ledger resolution, contract-id filtering,
 * empty-result handling, and error handling.
 *
 * Unlike ContractMonitor, EventMonitor uses the `events` returned from
 * `soroban.getEvents()` directly (no re-parsing through
 * `filterContractEvents`), so fixture-shaped `SorobanEvent` objects can be
 * used as-is. EventMonitor also has no syncService/alertService dependency.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import pino from 'pino';
import { EventMonitor } from '../../src/client/EventMonitor.js';
import type { EventMonitorConfig } from '../../src/client/EventMonitor.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';
import type { SorobanRpcProvider } from '../../src/client/SorobanRpcProvider.js';
import type { SorobanEvent } from '../../src/models/event.js';
import { fixtureSorobanEvent } from '../../src/mocks/fixtures.js';

const logger = pino({ level: 'silent' });

function makeSoroban(opts: {
  getLatestLedger?: () => Promise<{ sequence: number; closeTime: number }>;
  getEvents?: () => Promise<{ events: SorobanEvent[]; cursor: string | null }>;
}): SorobanRpcProvider {
  return {
    getLatestLedger: vi.fn(opts.getLatestLedger ?? (async () => ({ sequence: 5000, closeTime: 0 }))),
    getEvents: vi.fn(opts.getEvents ?? (async () => ({ events: [], cursor: null }))),
  } as unknown as SorobanRpcProvider;
}

describe('EventMonitor', () => {
  let monitor: EventMonitor | null;

  beforeEach(() => {
    monitor = null;
  });

  afterEach(() => {
    monitor?.stop();
  });

  function buildMonitor(
    soroban: SorobanRpcProvider,
    configOverrides: Partial<EventMonitorConfig> = {},
  ): EventMonitor {
    const config: EventMonitorConfig = {
      monitorId: 'evt-mon',
      ...configOverrides,
    };
    const m = new EventMonitor({ config, soroban, logger, defaultPollIntervalMs: 60_000 });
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
    it('uses config.startLedger when provided, without calling getLatestLedger', async () => {
      const soroban = makeSoroban({});
      const m = buildMonitor(soroban, { startLedger: 321 });

      await m.start();
      m.stop();

      expect(soroban.getLatestLedger).not.toHaveBeenCalled();
      expect(soroban.getEvents).toHaveBeenCalledWith({ startLedger: 321, limit: 200 });
    });

    it('falls back to getLatestLedger() - 1 when config.startLedger is not set', async () => {
      const soroban = makeSoroban({ getLatestLedger: async () => ({ sequence: 8080, closeTime: 0 }) });
      const m = buildMonitor(soroban, {});

      await m.start();
      m.stop();

      expect(soroban.getLatestLedger).toHaveBeenCalledTimes(1);
      expect(soroban.getEvents).toHaveBeenCalledWith({ startLedger: 8079, limit: 200 });
    });

    it('clamps the fallback start ledger to a minimum of 1', async () => {
      const soroban = makeSoroban({ getLatestLedger: async () => ({ sequence: 1, closeTime: 0 }) });
      const m = buildMonitor(soroban, {});

      await m.start();
      m.stop();

      expect(soroban.getEvents).toHaveBeenCalledWith({ startLedger: 1, limit: 200 });
    });

    it('treats a startLedger of 0 as falsy and falls back to getLatestLedger() - 1', async () => {
      const soroban = makeSoroban({ getLatestLedger: async () => ({ sequence: 500, closeTime: 0 }) });
      const m = buildMonitor(soroban, { startLedger: 0 });

      await m.start();
      m.stop();

      expect(soroban.getLatestLedger).toHaveBeenCalledTimes(1);
      expect(soroban.getEvents).toHaveBeenCalledWith({ startLedger: 499, limit: 200 });
    });
  });

  it('invokes the registered handler with the fetched events on a successful poll', async () => {
    const events = [
      fixtureSorobanEvent({ id: 'e1', ledgerSequence: 1000 }),
      fixtureSorobanEvent({ id: 'e2', ledgerSequence: 1001 }),
    ];
    const soroban = makeSoroban({ getEvents: async () => ({ events, cursor: 'c1' }) });
    const m = buildMonitor(soroban, { startLedger: 999 });
    const handler = vi.fn();
    m.onEvents(handler);

    await m.start();
    m.stop();

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(events);
  });

  describe('contract ID filtering', () => {
    it('passes only events whose contractId is in config.contractIds when the filter is set', async () => {
      const events = [
        fixtureSorobanEvent({ id: 'e1', contractId: 'C-KEEP', ledgerSequence: 1000 }),
        fixtureSorobanEvent({ id: 'e2', contractId: 'C-DROP', ledgerSequence: 1001 }),
      ];
      const soroban = makeSoroban({ getEvents: async () => ({ events, cursor: null }) });
      const m = buildMonitor(soroban, { startLedger: 999, contractIds: ['C-KEEP'] });
      const handler = vi.fn();
      m.onEvents(handler);

      await m.start();
      m.stop();

      expect(handler).toHaveBeenCalledTimes(1);
      const passed = handler.mock.calls[0]?.[0] as SorobanEvent[];
      expect(passed).toHaveLength(1);
      expect(passed[0]?.contractId).toBe('C-KEEP');
    });

    it('passes all events through when config.contractIds is unset', async () => {
      const events = [
        fixtureSorobanEvent({ id: 'e1', contractId: 'C-A', ledgerSequence: 1000 }),
        fixtureSorobanEvent({ id: 'e2', contractId: 'C-B', ledgerSequence: 1001 }),
      ];
      const soroban = makeSoroban({ getEvents: async () => ({ events, cursor: null }) });
      const m = buildMonitor(soroban, { startLedger: 999 });
      const handler = vi.fn();
      m.onEvents(handler);

      await m.start();
      m.stop();

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler.mock.calls[0]?.[0]).toHaveLength(2);
    });

    it('does not call the handler when no events match a configured contractIds filter', async () => {
      const events = [fixtureSorobanEvent({ id: 'e1', contractId: 'C-OTHER', ledgerSequence: 1000 })];
      const soroban = makeSoroban({ getEvents: async () => ({ events, cursor: null }) });
      const m = buildMonitor(soroban, { startLedger: 999, contractIds: ['C-KEEP'] });
      const handler = vi.fn();
      m.onEvents(handler);

      await m.start();
      m.stop();

      expect(handler).not.toHaveBeenCalled();
    });
  });

  it('does not call the handler when zero events are returned', async () => {
    const soroban = makeSoroban({});
    const m = buildMonitor(soroban, { startLedger: 100 });
    const handler = vi.fn();
    m.onEvents(handler);

    await m.start();
    m.stop();

    expect(handler).not.toHaveBeenCalled();
  });

  it('does not crash when soroban.getEvents rejects, and keeps running', async () => {
    const soroban = makeSoroban({
      getEvents: async () => {
        throw new Error('rpc down');
      },
    });
    const m = buildMonitor(soroban, { startLedger: 100 });
    const handler = vi.fn();
    m.onEvents(handler);

    await expect(m.start()).resolves.not.toThrow();
    expect(m.isRunning).toBe(true);
    m.stop();

    expect(handler).not.toHaveBeenCalled();
  });
});
