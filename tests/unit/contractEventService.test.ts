/**
 * @group unit
 * Tests for the ContractEventService — queries and filters Soroban contract events.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ContractEventService } from '../../src/services/ContractEventService.js';
import type { SorobanRpcProvider } from '../../src/client/SorobanRpcProvider.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';
import {
  FIXTURE_CONTRACT_ID,
  FIXTURE_ACCOUNT_ID,
  FIXTURE_TX_HASH,
  FIXTURE_TIMESTAMP_ISO,
} from '../../src/mocks/fixtures.js';
import pino from 'pino';

const logger = pino({ level: 'silent' });

// FIXTURE_CONTRACT_ID is a readable placeholder that does not pass the real
// Stellar StrKey checksum used by `isValidContractId`. ContractEventService
// gates on that validator, so success-path tests need real valid contract IDs.
const VALID_CONTRACT_ID = 'CAEQSCIJBEEQSCIJBEEQSCIJBEEQSCIJBEEQSCIJBEEQSCIJBEEQTD2L';
const OTHER_VALID_CONTRACT_ID = 'CABQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGCK3';

/**
 * Raw Soroban RPC event envelope, as returned over the wire and consumed by
 * `parseSorobanEvent`/`filterContractEvents` (see src/parsers/sorobanEvent.ts).
 * Field names intentionally differ from the parsed `SorobanEvent` model
 * (`ledger` not `ledgerSequence`, `topic` not `topics`, ISO closedAt). The
 * contractId/txHash payload values themselves are not StrKey-validated by
 * the parser, so fixture constants are fine to reuse here.
 */
const rawEvent = (overrides: Record<string, unknown> = {}) => ({
  id: '1000-0-0',
  type: 'contract',
  ledger: 1000,
  ledgerClosedAt: FIXTURE_TIMESTAMP_ISO,
  contractId: VALID_CONTRACT_ID,
  txHash: FIXTURE_TX_HASH,
  topic: ['transfer', FIXTURE_ACCOUNT_ID],
  value: { amount: '1000000000' },
  ...overrides,
});

describe('ContractEventService', () => {
  let fakeSoroban: { getEvents: ReturnType<typeof vi.fn> };
  let service: ContractEventService;

  beforeEach(() => {
    fakeSoroban = { getEvents: vi.fn() };
    service = new ContractEventService(fakeSoroban as unknown as SorobanRpcProvider, logger);
  });

  describe('successful calls', () => {
    it('returns ok with events, nextCursor, and totalFetched', async () => {
      fakeSoroban.getEvents.mockResolvedValue({
        events: [rawEvent()],
        cursor: 'cursor-abc',
      });

      const result = await service.queryEvents({ contractId: VALID_CONTRACT_ID, startLedger: 1000 });

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.events).toHaveLength(1);
      expect(result.value.events[0]?.contractId).toBe(VALID_CONTRACT_ID);
      expect(result.value.nextCursor).toBe('cursor-abc');
      expect(result.value.totalFetched).toBe(1);
    });

    it('passes startLedger, contractId, topicFilters, cursor, and a default limit of 200 to soroban.getEvents', async () => {
      fakeSoroban.getEvents.mockResolvedValue({ events: [], cursor: null });

      await service.queryEvents({ contractId: VALID_CONTRACT_ID, startLedger: 5000 });

      expect(fakeSoroban.getEvents).toHaveBeenCalledWith({
        startLedger: 5000,
        contractId: VALID_CONTRACT_ID,
        topicFilters: undefined,
        limit: 200,
        cursor: undefined,
      });
    });

    it('passes through an explicit limit, cursor, and topicFilters', async () => {
      fakeSoroban.getEvents.mockResolvedValue({ events: [], cursor: null });

      await service.queryEvents({
        contractId: VALID_CONTRACT_ID,
        startLedger: 5000,
        limit: 25,
        cursor: 'in-cursor',
        topicFilters: ['transfer'],
      });

      expect(fakeSoroban.getEvents).toHaveBeenCalledWith({
        startLedger: 5000,
        contractId: VALID_CONTRACT_ID,
        topicFilters: ['transfer'],
        limit: 25,
        cursor: 'in-cursor',
      });
    });

    it('applies filterContractEvents end-to-end: only the target contract survives among multiple contracts', async () => {
      fakeSoroban.getEvents.mockResolvedValue({
        events: [
          rawEvent({ id: '1000-0-0', contractId: VALID_CONTRACT_ID }),
          rawEvent({ id: '1000-0-1', contractId: OTHER_VALID_CONTRACT_ID }),
          rawEvent({ id: '1000-0-2', contractId: VALID_CONTRACT_ID }),
        ],
        cursor: 'cursor-xyz',
      });

      const result = await service.queryEvents({ contractId: VALID_CONTRACT_ID, startLedger: 1000 });

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.events).toHaveLength(2);
      expect(result.value.events.every((e) => e.contractId === VALID_CONTRACT_ID)).toBe(true);
      expect(result.value.totalFetched).toBe(2);
      // nextCursor is passed through from the raw provider response, independent of filtering.
      expect(result.value.nextCursor).toBe('cursor-xyz');
    });

    it('applies topic filters end-to-end: only events matching all topic filters survive', async () => {
      fakeSoroban.getEvents.mockResolvedValue({
        events: [
          rawEvent({ id: '1000-0-0', topic: ['transfer', FIXTURE_ACCOUNT_ID] }),
          rawEvent({ id: '1000-0-1', topic: ['mint', FIXTURE_ACCOUNT_ID] }),
        ],
        cursor: null,
      });

      const result = await service.queryEvents({
        contractId: VALID_CONTRACT_ID,
        startLedger: 1000,
        topicFilters: ['transfer'],
      });

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.events).toHaveLength(1);
      expect(result.value.events[0]?.id).toBe('1000-0-0');
    });

    it('returns an empty result when no raw events match the contract ID', async () => {
      fakeSoroban.getEvents.mockResolvedValue({
        events: [rawEvent({ contractId: OTHER_VALID_CONTRACT_ID })],
        cursor: null,
      });

      const result = await service.queryEvents({ contractId: VALID_CONTRACT_ID, startLedger: 1000 });

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.events).toHaveLength(0);
      expect(result.value.totalFetched).toBe(0);
    });
  });

  describe('invalid parameters', () => {
    it('short-circuits with INVALID_CONTRACT_ID for a malformed contract ID without calling soroban', async () => {
      const result = await service.queryEvents({ contractId: 'not-valid', startLedger: 1000 });

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error).toBeInstanceOf(PulseerSdkError);
      expect(result.error.code).toBe(ErrorCode.INVALID_CONTRACT_ID);
      expect(fakeSoroban.getEvents).not.toHaveBeenCalled();
    });

    it('rejects an empty string contract ID', async () => {
      const result = await service.queryEvents({ contractId: '', startLedger: 1000 });
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error.code).toBe(ErrorCode.INVALID_CONTRACT_ID);
      expect(fakeSoroban.getEvents).not.toHaveBeenCalled();
    });

    it('rejects the readable-but-checksum-invalid FIXTURE_CONTRACT_ID placeholder', async () => {
      const result = await service.queryEvents({ contractId: FIXTURE_CONTRACT_ID, startLedger: 1000 });
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error.code).toBe(ErrorCode.INVALID_CONTRACT_ID);
      expect(fakeSoroban.getEvents).not.toHaveBeenCalled();
    });
  });

  describe('failed requests / error handling', () => {
    it('wraps a generic rejection as a PulseerSdkError with SOROBAN_RPC_FAILED', async () => {
      fakeSoroban.getEvents.mockRejectedValue(new Error('rpc unavailable'));

      const result = await service.queryEvents({ contractId: VALID_CONTRACT_ID, startLedger: 1000 });

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error).toBeInstanceOf(PulseerSdkError);
      expect(result.error.code).toBe(ErrorCode.SOROBAN_RPC_FAILED);
      expect(result.error.message).toContain(VALID_CONTRACT_ID);
      expect(result.error.cause).toBeInstanceOf(Error);
    });

    it('does not double-wrap a PulseerSdkError raised by the provider', async () => {
      const originalError = new PulseerSdkError(ErrorCode.SOROBAN_RPC_FAILED, 'custom rpc failure');
      fakeSoroban.getEvents.mockRejectedValue(originalError);

      const result = await service.queryEvents({ contractId: VALID_CONTRACT_ID, startLedger: 1000 });

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error).toBe(originalError);
      expect(result.error.message).toBe('custom rpc failure');
    });

    it('never throws to the caller even when the provider rejects', async () => {
      fakeSoroban.getEvents.mockRejectedValue(new Error('boom'));
      await expect(
        service.queryEvents({ contractId: VALID_CONTRACT_ID, startLedger: 1000 }),
      ).resolves.not.toThrow();
    });
  });
});
