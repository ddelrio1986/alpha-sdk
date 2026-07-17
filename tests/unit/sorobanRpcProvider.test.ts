/**
 * @group unit
 * Tests for SorobanRpcProvider: successful calls, failed/retried requests,
 * event serialization, and error handling.
 *
 * Like HorizonProvider, SorobanRpcProvider constructs its own `rpc.Server`
 * internally. Its underlying methods (getLatestLedger/getNetwork/getEvents)
 * are plain async calls (no chain builder), so the fake just implements
 * those three methods directly and is swapped onto the private `server` field.
 */
import { describe, it, expect, vi } from 'vitest';
import pino from 'pino';
import { SorobanRpcProvider } from '../../src/client/SorobanRpcProvider.js';

const logger = pino({ level: 'silent' });

const RAW_EVENT = {
  id: '1000-0-1',
  type: 'contract',
  ledger: 1000,
  ledgerClosedAt: '2025-06-01T12:00:00.000Z',
  contractId: 'CDEF1234567890EXAMPLESOROBANCONTRACT0000000000000000000000',
  txHash: 'a'.repeat(64),
  topic: ['transfer', 'GABC'],
  value: { amount: '1000000000' },
};

function makeProvider(maxRetries = 3) {
  return new SorobanRpcProvider({ sorobanRpcUrl: 'https://soroban-testnet.stellar.org', logger, maxRetries });
}

function setServer(provider: SorobanRpcProvider, server: Record<string, unknown>) {
  (provider as unknown as { server: unknown }).server = server;
}

describe('SorobanRpcProvider', () => {
  describe('getNetworkInfo', () => {
    it('combines getLatestLedger and getNetwork into a SorobanNetworkInfo', async () => {
      const provider = makeProvider();
      setServer(provider, {
        getLatestLedger: vi.fn().mockResolvedValue({ sequence: 1000, closeTime: 1748779200 }),
        getNetwork: vi.fn().mockResolvedValue({ protocolVersion: 21, passphrase: 'Test SDF Network ; September 2015' }),
      });

      const info = await provider.getNetworkInfo();

      expect(info.latestLedger).toBe(1000);
      expect(info.protocolVersion).toBe(21);
      expect(info.latestLedgerCloseTime).toBe(new Date(1748779200 * 1000).toISOString());
    });

    it('defaults protocolVersion to 0 when the RPC omits it', async () => {
      const provider = makeProvider();
      setServer(provider, {
        getLatestLedger: vi.fn().mockResolvedValue({ sequence: 1000, closeTime: 1748779200 }),
        getNetwork: vi.fn().mockResolvedValue({}),
      });

      const info = await provider.getNetworkInfo();
      expect(info.protocolVersion).toBe(0);
    });

    it('propagates errors when the RPC node is unreachable', async () => {
      const provider = makeProvider(1);
      setServer(provider, {
        getLatestLedger: vi.fn().mockRejectedValue(new Error('RPC unreachable')),
        getNetwork: vi.fn().mockResolvedValue({ protocolVersion: 21 }),
      });

      await expect(provider.getNetworkInfo()).rejects.toThrow('RPC unreachable');
    });

    it('retries a transient failure and succeeds on the second attempt', async () => {
      const provider = makeProvider(2);
      const getLatestLedger = vi.fn()
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce({ sequence: 1000, closeTime: 1748779200 });
      setServer(provider, {
        getLatestLedger,
        getNetwork: vi.fn().mockResolvedValue({ protocolVersion: 21 }),
      });

      const info = await provider.getNetworkInfo();
      expect(info.latestLedger).toBe(1000);
      expect(getLatestLedger).toHaveBeenCalledTimes(2);
    });
  });

  describe('getEvents', () => {
    it('parses matched events and returns the last event id as cursor', async () => {
      const provider = makeProvider();
      const getEvents = vi.fn().mockResolvedValue({ events: [RAW_EVENT], cursor: 'next-cursor' });
      setServer(provider, { getEvents });

      const result = await provider.getEvents({ startLedger: 1000, contractId: RAW_EVENT.contractId });

      expect(result.events).toHaveLength(1);
      expect(result.events[0]?.contractId).toBe(RAW_EVENT.contractId);
      expect(result.cursor).toBe(RAW_EVENT.id);
      expect(getEvents).toHaveBeenCalledWith(
        expect.objectContaining({
          startLedger: 1000,
          filters: [expect.objectContaining({ type: 'contract', contractIds: [RAW_EVENT.contractId] })],
        }),
      );
    });

    it('omits contract filters entirely when no contractId is given', async () => {
      const provider = makeProvider();
      const getEvents = vi.fn().mockResolvedValue({ events: [], cursor: '' });
      setServer(provider, { getEvents });

      await provider.getEvents({ startLedger: 1000 });

      expect(getEvents).toHaveBeenCalledWith(expect.objectContaining({ filters: [] }));
    });

    it('returns a null cursor when no events are returned', async () => {
      const provider = makeProvider();
      setServer(provider, { getEvents: vi.fn().mockResolvedValue({ events: [] }) });

      const result = await provider.getEvents({ startLedger: 1000 });
      expect(result.events).toEqual([]);
      expect(result.cursor).toBeNull();
    });

    it('applies the default limit of 200 when none is given', async () => {
      const provider = makeProvider();
      const getEvents = vi.fn().mockResolvedValue({ events: [] });
      setServer(provider, { getEvents });

      await provider.getEvents({ startLedger: 1000 });
      expect(getEvents).toHaveBeenCalledWith(expect.objectContaining({ limit: 200 }));
    });

    it('propagates errors from the RPC node', async () => {
      const provider = makeProvider(1);
      setServer(provider, { getEvents: vi.fn().mockRejectedValue(new Error('invalid parameters')) });

      await expect(provider.getEvents({ startLedger: 1000 })).rejects.toThrow('invalid parameters');
    });
  });

  describe('getLatestLedger', () => {
    it('returns the latest ledger sequence', async () => {
      const provider = makeProvider();
      setServer(provider, { getLatestLedger: vi.fn().mockResolvedValue({ sequence: 2000, closeTime: 123 }) });

      const result = await provider.getLatestLedger();
      expect(result.sequence).toBe(2000);
    });
  });

  describe('healthCheck', () => {
    it('reports latency, latest ledger, and protocol version on success', async () => {
      const provider = makeProvider();
      setServer(provider, {
        getLatestLedger: vi.fn().mockResolvedValue({ sequence: 1000, closeTime: 1748779200 }),
        getNetwork: vi.fn().mockResolvedValue({ protocolVersion: 21 }),
      });

      const health = await provider.healthCheck();
      expect(health.latestLedger).toBe(1000);
      expect(health.protocolVersion).toBe(21);
      expect(health.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it('propagates errors when the network info call fails', async () => {
      const provider = makeProvider(1);
      setServer(provider, {
        getLatestLedger: vi.fn().mockRejectedValue(new Error('down')),
        getNetwork: vi.fn().mockResolvedValue({}),
      });

      await expect(provider.healthCheck()).rejects.toThrow('down');
    });
  });
});
