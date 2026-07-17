/**
 * @group unit
 * Tests for the TransactionLookupService — resolves transactions by hash.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TransactionLookupService } from '../../src/services/TransactionLookupService.js';
import type { HorizonProvider } from '../../src/client/HorizonProvider.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';
import { fixtureTransaction, FIXTURE_TX_HASH } from '../../src/mocks/fixtures.js';
import pino from 'pino';

const logger = pino({ level: 'silent' });

describe('TransactionLookupService', () => {
  let fakeHorizon: { getTransaction: ReturnType<typeof vi.fn> };
  let service: TransactionLookupService;

  beforeEach(() => {
    fakeHorizon = { getTransaction: vi.fn() };
    service = new TransactionLookupService(fakeHorizon as unknown as HorizonProvider, logger);
  });

  describe('lookup() — successful calls', () => {
    it('returns ok with the resolved transaction and enriched: true', async () => {
      const transaction = fixtureTransaction();
      fakeHorizon.getTransaction.mockResolvedValue(transaction);

      const result = await service.lookup(FIXTURE_TX_HASH);

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.transaction).toEqual(transaction);
      expect(result.value.enriched).toBe(true);
      expect(fakeHorizon.getTransaction).toHaveBeenCalledWith(FIXTURE_TX_HASH);
    });

    it('normalises the hash before calling the provider', async () => {
      fakeHorizon.getTransaction.mockResolvedValue(fixtureTransaction());

      await service.lookup(FIXTURE_TX_HASH);

      expect(fakeHorizon.getTransaction).toHaveBeenCalledWith(FIXTURE_TX_HASH.toLowerCase());
    });
  });

  describe('lookup() — invalid parameters', () => {
    it('short-circuits with INVALID_TX_HASH for a malformed hash without calling horizon', async () => {
      const result = await service.lookup('not-a-valid-hash');

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error).toBeInstanceOf(PulseerSdkError);
      expect(result.error.code).toBe(ErrorCode.INVALID_TX_HASH);
      expect(fakeHorizon.getTransaction).not.toHaveBeenCalled();
    });

    it('rejects a hash of the wrong length', async () => {
      const result = await service.lookup('a'.repeat(63));
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error.code).toBe(ErrorCode.INVALID_TX_HASH);
      expect(fakeHorizon.getTransaction).not.toHaveBeenCalled();
    });

    it('rejects an uppercase hash (isValidHash requires lowercase hex)', async () => {
      const result = await service.lookup('A'.repeat(64));
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error.code).toBe(ErrorCode.INVALID_TX_HASH);
      expect(fakeHorizon.getTransaction).not.toHaveBeenCalled();
    });

    it('rejects an empty string hash', async () => {
      const result = await service.lookup('');
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error.code).toBe(ErrorCode.INVALID_TX_HASH);
    });
  });

  describe('lookup() — failed requests / error handling', () => {
    it('wraps a generic rejection as a PulseerSdkError with HORIZON_REQUEST_FAILED', async () => {
      fakeHorizon.getTransaction.mockRejectedValue(new Error('not found'));

      const result = await service.lookup(FIXTURE_TX_HASH);

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error).toBeInstanceOf(PulseerSdkError);
      expect(result.error.code).toBe(ErrorCode.HORIZON_REQUEST_FAILED);
      expect(result.error.message).toContain(FIXTURE_TX_HASH);
      expect(result.error.cause).toBeInstanceOf(Error);
    });

    it('does not double-wrap a PulseerSdkError raised by the provider', async () => {
      const originalError = new PulseerSdkError(ErrorCode.HORIZON_REQUEST_FAILED, 'custom tx failure');
      fakeHorizon.getTransaction.mockRejectedValue(originalError);

      const result = await service.lookup(FIXTURE_TX_HASH);

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('expected err result');
      expect(result.error).toBe(originalError);
      expect(result.error.message).toBe('custom tx failure');
    });

    it('never throws to the caller even when the provider rejects', async () => {
      fakeHorizon.getTransaction.mockRejectedValue(new Error('boom'));
      await expect(service.lookup(FIXTURE_TX_HASH)).resolves.not.toThrow();
    });
  });

  describe('lookupMany()', () => {
    it('resolves in parallel, preserving input order, with independent success/invalid/failure results', async () => {
      const validHash1 = 'a'.repeat(64);
      const validHash2 = 'b'.repeat(64);
      const invalidHash = 'not-a-valid-hash';

      fakeHorizon.getTransaction.mockImplementation((hash: string) => {
        if (hash === validHash2) {
          return Promise.reject(new Error('not found'));
        }
        return Promise.resolve(fixtureTransaction({ hash }));
      });

      const results = await service.lookupMany([validHash1, invalidHash, validHash2]);

      expect(results).toHaveLength(3);

      // Order preserved: index 0 -> success
      expect(results[0]?.ok).toBe(true);
      if (results[0]?.ok) {
        expect(results[0].value.transaction.hash).toBe(validHash1);
      }

      // Order preserved: index 1 -> invalid parameter, independent of others
      expect(results[1]?.ok).toBe(false);
      if (!results[1]?.ok) {
        expect(results[1]?.error.code).toBe(ErrorCode.INVALID_TX_HASH);
      }

      // Order preserved: index 2 -> provider failure, independent of others
      expect(results[2]?.ok).toBe(false);
      if (!results[2]?.ok) {
        expect(results[2]?.error.code).toBe(ErrorCode.HORIZON_REQUEST_FAILED);
      }

      // Provider only called for the two syntactically valid hashes.
      expect(fakeHorizon.getTransaction).toHaveBeenCalledTimes(2);
    });

    it('returns an empty array for an empty input list', async () => {
      const results = await service.lookupMany([]);
      expect(results).toEqual([]);
      expect(fakeHorizon.getTransaction).not.toHaveBeenCalled();
    });

    it('handles an all-success batch', async () => {
      const hashes = ['a'.repeat(64), 'b'.repeat(64), 'c'.repeat(64)];
      fakeHorizon.getTransaction.mockImplementation((hash: string) =>
        Promise.resolve(fixtureTransaction({ hash })),
      );

      const results = await service.lookupMany(hashes);

      expect(results.every((r) => r.ok)).toBe(true);
      expect(results.map((r) => (r.ok ? r.value.transaction.hash : null))).toEqual(hashes);
    });
  });
});
