/**
 * @group unit
 * Tests for the AccountActivityService — aggregates account snapshot,
 * operations, and transactions into a unified activity view.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AccountActivityService } from '../../src/services/AccountActivityService.js';
import type { HorizonProvider } from '../../src/client/HorizonProvider.js';
import type { HorizonOperationEvent } from '../../src/models/event.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';
import {
  fixtureAccountSnapshot,
  fixtureTransaction,
  FIXTURE_ACCOUNT_ID,
} from '../../src/mocks/fixtures.js';
import pino from 'pino';

const logger = pino({ level: 'silent' });

// FIXTURE_ACCOUNT_ID is a readable placeholder that does not pass the real
// Stellar StrKey checksum used by `isValidAccountId`. AccountActivityService
// gates on that validator, so success-path tests need a real valid account ID.
const VALID_ACCOUNT_ID = 'GDVEU3DD4KOFECV66VIHWEZOYX4ZKR3WV27L464SIIPOU2IUI3JCZA57';

const fixtureOperation = (overrides: Partial<HorizonOperationEvent> = {}): HorizonOperationEvent => ({
  pagingToken: '4398046511104',
  ledgerSequence: 1000,
  ledgerClosedAt: 1748779200,
  txHash: 'a'.repeat(64),
  operationType: 'payment',
  sourceAccount: FIXTURE_ACCOUNT_ID,
  transactionSuccessful: true,
  fields: {},
  ...overrides,
});

describe('AccountActivityService', () => {
  let fakeHorizon: {
    getAccount: ReturnType<typeof vi.fn>;
    getAccountOperations: ReturnType<typeof vi.fn>;
    getAccountTransactions: ReturnType<typeof vi.fn>;
  };
  let service: AccountActivityService;

  beforeEach(() => {
    fakeHorizon = {
      getAccount: vi.fn(),
      getAccountOperations: vi.fn(),
      getAccountTransactions: vi.fn(),
    };
    service = new AccountActivityService(fakeHorizon as unknown as HorizonProvider, logger);
  });

  describe('successful calls', () => {
    it('returns ok with snapshot, operations, transactions, and a computed activityRecord', async () => {
      const snapshot = fixtureAccountSnapshot({ ledgerSequence: 1000 });
      const operations = [
        fixtureOperation({ ledgerSequence: 995 }),
        fixtureOperation({ ledgerSequence: 990 }),
        fixtureOperation({ ledgerSequence: 1000 }),
      ];
      const transactions = [
        fixtureTransaction({ hash: 'a'.repeat(64), successful: true }),
        fixtureTransaction({ hash: 'b'.repeat(64), successful: false }),
        fixtureTransaction({ hash: 'c'.repeat(64), successful: true }),
      ];

      fakeHorizon.getAccount.mockResolvedValue(snapshot);
      fakeHorizon.getAccountOperations.mockResolvedValue(operations);
      fakeHorizon.getAccountTransactions.mockResolvedValue(transactions);

      const result = await service.fetchActivity({ accountId: VALID_ACCOUNT_ID });

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');

      expect(result.value.snapshot).toEqual(snapshot);
      expect(result.value.operations).toEqual(operations);
      expect(result.value.transactions).toEqual(transactions);

      expect(result.value.activityRecord).toEqual({
        accountId: VALID_ACCOUNT_ID,
        fromLedger: 990,
        toLedger: 1000,
        operationCount: 3,
        transactionCount: 3,
        failedTransactionCount: 1,
      });
    });

    it('falls back to the snapshot ledger for fromLedger/toLedger when there are no operations', async () => {
      const snapshot = fixtureAccountSnapshot({ ledgerSequence: 4242 });

      fakeHorizon.getAccount.mockResolvedValue(snapshot);
      fakeHorizon.getAccountOperations.mockResolvedValue([]);
      fakeHorizon.getAccountTransactions.mockResolvedValue([]);

      const result = await service.fetchActivity({ accountId: VALID_ACCOUNT_ID });

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');

      expect(result.value.activityRecord.fromLedger).toBe(4242);
      expect(result.value.activityRecord.toLedger).toBe(4242);
      expect(result.value.activityRecord.operationCount).toBe(0);
      expect(result.value.activityRecord.transactionCount).toBe(0);
      expect(result.value.activityRecord.failedTransactionCount).toBe(0);
    });

    it('counts zero failed transactions when all succeed', async () => {
      fakeHorizon.getAccount.mockResolvedValue(fixtureAccountSnapshot());
      fakeHorizon.getAccountOperations.mockResolvedValue([fixtureOperation()]);
      fakeHorizon.getAccountTransactions.mockResolvedValue([
        fixtureTransaction({ successful: true }),
        fixtureTransaction({ successful: true }),
      ]);

      const result = await service.fetchActivity({ accountId: VALID_ACCOUNT_ID });

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.activityRecord.failedTransactionCount).toBe(0);
    });

    it('passes cursor and limit through to horizon.getAccountOperations/getAccountTransactions', async () => {
      fakeHorizon.getAccount.mockResolvedValue(fixtureAccountSnapshot());
      fakeHorizon.getAccountOperations.mockResolvedValue([]);
      fakeHorizon.getAccountTransactions.mockResolvedValue([]);

      await service.fetchActivity({ accountId: VALID_ACCOUNT_ID, cursor: 'cursor-123', limit: 50 });

      expect(fakeHorizon.getAccountOperations).toHaveBeenCalledWith(VALID_ACCOUNT_ID, 'cursor-123', 50);
      expect(fakeHorizon.getAccountTransactions).toHaveBeenCalledWith(VALID_ACCOUNT_ID, 'cursor-123', 50);
      expect(fakeHorizon.getAccount).toHaveBeenCalledWith(VALID_ACCOUNT_ID);
    });

    it('fetches account, operations, and transactions in parallel', async () => {
      fakeHorizon.getAccount.mockResolvedValue(fixtureAccountSnapshot());
      fakeHorizon.getAccountOperations.mockResolvedValue([]);
      fakeHorizon.getAccountTransactions.mockResolvedValue([]);

      await service.fetchActivity({ accountId: VALID_ACCOUNT_ID });

      expect(fakeHorizon.getAccount).toHaveBeenCalledTimes(1);
      expect(fakeHorizon.getAccountOperations).toHaveBeenCalledTimes(1);
      expect(fakeHorizon.getAccountTransactions).toHaveBeenCalledTimes(1);
    });
  });

  describe('invalid parameters', () => {
    it('short-circuits with INVALID_ACCOUNT_ID for a malformed account ID without calling horizon', async () => {
      const result = await service.fetchActivity({ accountId: 'not-valid' });

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error).toBeInstanceOf(PulseerSdkError);
      expect(result.error.code).toBe(ErrorCode.INVALID_ACCOUNT_ID);

      expect(fakeHorizon.getAccount).not.toHaveBeenCalled();
      expect(fakeHorizon.getAccountOperations).not.toHaveBeenCalled();
      expect(fakeHorizon.getAccountTransactions).not.toHaveBeenCalled();
    });

    it('rejects an empty string account ID', async () => {
      const result = await service.fetchActivity({ accountId: '' });
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error.code).toBe(ErrorCode.INVALID_ACCOUNT_ID);
      expect(fakeHorizon.getAccount).not.toHaveBeenCalled();
    });

    it('rejects the readable-but-checksum-invalid FIXTURE_ACCOUNT_ID placeholder', async () => {
      const result = await service.fetchActivity({ accountId: FIXTURE_ACCOUNT_ID });
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error.code).toBe(ErrorCode.INVALID_ACCOUNT_ID);
      expect(fakeHorizon.getAccount).not.toHaveBeenCalled();
    });
  });

  describe('failed requests / error handling', () => {
    it('wraps a generic rejection as a PulseerSdkError with HORIZON_REQUEST_FAILED', async () => {
      fakeHorizon.getAccount.mockRejectedValue(new Error('network down'));
      fakeHorizon.getAccountOperations.mockResolvedValue([]);
      fakeHorizon.getAccountTransactions.mockResolvedValue([]);

      const result = await service.fetchActivity({ accountId: VALID_ACCOUNT_ID });

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error).toBeInstanceOf(PulseerSdkError);
      expect(result.error.code).toBe(ErrorCode.HORIZON_REQUEST_FAILED);
      expect(result.error.message).toContain(VALID_ACCOUNT_ID);
      expect(result.error.cause).toBeInstanceOf(Error);
    });

    it('does not double-wrap a PulseerSdkError raised by the provider', async () => {
      const originalError = new PulseerSdkError(ErrorCode.HORIZON_REQUEST_FAILED, 'custom horizon failure');
      fakeHorizon.getAccount.mockResolvedValue(fixtureAccountSnapshot());
      fakeHorizon.getAccountOperations.mockRejectedValue(originalError);
      fakeHorizon.getAccountTransactions.mockResolvedValue([]);

      const result = await service.fetchActivity({ accountId: VALID_ACCOUNT_ID });

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error).toBe(originalError);
      expect(result.error.message).toBe('custom horizon failure');
    });

    it('never throws to the caller even when a provider call rejects', async () => {
      fakeHorizon.getAccount.mockRejectedValue(new Error('boom'));
      fakeHorizon.getAccountOperations.mockRejectedValue(new Error('boom'));
      fakeHorizon.getAccountTransactions.mockRejectedValue(new Error('boom'));

      await expect(service.fetchActivity({ accountId: VALID_ACCOUNT_ID })).resolves.not.toThrow();
    });
  });
});
