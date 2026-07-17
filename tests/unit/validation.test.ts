/**
 * @group unit
 * Tests for account, contract, cursor and event Zod validation schemas.
 */
import { describe, it, expect } from 'vitest';
import {
  AccountIdSchema,
  AccountBalanceSchema,
  AccountSnapshotSchema,
  AccountActivityRecordSchema,
} from '../../src/validation/account.js';
import { ContractIdSchema, ContractDescriptorSchema } from '../../src/validation/contract.js';
import {
  CursorKindSchema,
  CursorSchema,
  CursorStateSchema,
  CursorCheckpointSchema,
} from '../../src/validation/cursor.js';
import {
  SorobanEventTypeSchema,
  SorobanEventSchema,
  HorizonOperationEventSchema,
} from '../../src/validation/event.js';

const VALID_ACCOUNT_ID = 'G' + 'A'.repeat(55);
const VALID_CONTRACT_ID = 'C' + 'A'.repeat(55);
const VALID_TX_HASH = 'a'.repeat(64);

describe('validation/account', () => {
  describe('AccountIdSchema', () => {
    it('accepts a valid 56-char string starting with G', () => {
      expect(AccountIdSchema.safeParse(VALID_ACCOUNT_ID).success).toBe(true);
    });

    it('rejects a string of the wrong length', () => {
      const result = AccountIdSchema.safeParse('G' + 'A'.repeat(10));
      expect(result.success).toBe(false);
    });

    it('rejects a string with the wrong prefix', () => {
      const result = AccountIdSchema.safeParse('C' + 'A'.repeat(55));
      expect(result.success).toBe(false);
    });
  });

  describe('AccountBalanceSchema', () => {
    const validBalance = {
      assetCode: 'XLM',
      assetIssuer: VALID_ACCOUNT_ID,
      balance: '100.5000000',
      isNative: true,
    };

    it('accepts a valid balance object', () => {
      expect(AccountBalanceSchema.safeParse(validBalance).success).toBe(true);
    });

    it('rejects a non-decimal balance string', () => {
      const result = AccountBalanceSchema.safeParse({ ...validBalance, balance: 'not-a-number' });
      expect(result.success).toBe(false);
    });

    it('rejects an empty assetCode', () => {
      const result = AccountBalanceSchema.safeParse({ ...validBalance, assetCode: '' });
      expect(result.success).toBe(false);
    });
  });

  describe('AccountSnapshotSchema', () => {
    const validSnapshot = {
      accountId: VALID_ACCOUNT_ID,
      ledgerSequence: 1000,
      ledgerClosedAt: 1_700_000_000,
      balances: [
        {
          assetCode: 'XLM',
          assetIssuer: VALID_ACCOUNT_ID,
          balance: '100.5000000',
          isNative: true,
        },
      ],
      sequenceNumber: '123456789',
      subentryCount: 2,
    };

    it('accepts a valid full snapshot object', () => {
      expect(AccountSnapshotSchema.safeParse(validSnapshot).success).toBe(true);
    });

    it('rejects a negative subentryCount', () => {
      const result = AccountSnapshotSchema.safeParse({ ...validSnapshot, subentryCount: -1 });
      expect(result.success).toBe(false);
    });

    it('rejects a ledgerSequence of 0', () => {
      const result = AccountSnapshotSchema.safeParse({ ...validSnapshot, ledgerSequence: 0 });
      expect(result.success).toBe(false);
    });

    it('rejects a negative ledgerSequence', () => {
      const result = AccountSnapshotSchema.safeParse({ ...validSnapshot, ledgerSequence: -5 });
      expect(result.success).toBe(false);
    });
  });

  describe('AccountActivityRecordSchema', () => {
    const validActivity = {
      accountId: VALID_ACCOUNT_ID,
      fromLedger: 1000,
      toLedger: 2000,
      operationCount: 5,
      transactionCount: 3,
      failedTransactionCount: 0,
    };

    it('accepts a valid activity record', () => {
      expect(AccountActivityRecordSchema.safeParse(validActivity).success).toBe(true);
    });

    it('rejects a fromLedger of 0 (must be positive)', () => {
      const result = AccountActivityRecordSchema.safeParse({ ...validActivity, fromLedger: 0 });
      expect(result.success).toBe(false);
    });

    it('rejects a negative operationCount', () => {
      const result = AccountActivityRecordSchema.safeParse({
        ...validActivity,
        operationCount: -1,
      });
      expect(result.success).toBe(false);
    });
  });
});

describe('validation/contract', () => {
  describe('ContractIdSchema', () => {
    it('accepts a valid 56-char string starting with C', () => {
      expect(ContractIdSchema.safeParse(VALID_CONTRACT_ID).success).toBe(true);
    });

    it('rejects the wrong prefix', () => {
      const result = ContractIdSchema.safeParse(VALID_ACCOUNT_ID);
      expect(result.success).toBe(false);
    });

    it('rejects the wrong length', () => {
      const result = ContractIdSchema.safeParse('C' + 'A'.repeat(10));
      expect(result.success).toBe(false);
    });
  });

  describe('ContractDescriptorSchema', () => {
    it('accepts a valid full descriptor object', () => {
      const result = ContractDescriptorSchema.safeParse({
        contractId: VALID_CONTRACT_ID,
        label: 'My Contract',
        topicFilters: ['transfer', 'mint'],
      });
      expect(result.success).toBe(true);
    });

    it('accepts a descriptor with only the required contractId field', () => {
      const result = ContractDescriptorSchema.safeParse({ contractId: VALID_CONTRACT_ID });
      expect(result.success).toBe(true);
    });

    it('rejects an invalid contractId', () => {
      const result = ContractDescriptorSchema.safeParse({ contractId: 'not-a-contract-id' });
      expect(result.success).toBe(false);
    });
  });
});

describe('validation/cursor', () => {
  describe('CursorKindSchema', () => {
    it('accepts ledger, paging_token and event_sequence', () => {
      expect(CursorKindSchema.safeParse('ledger').success).toBe(true);
      expect(CursorKindSchema.safeParse('paging_token').success).toBe(true);
      expect(CursorKindSchema.safeParse('event_sequence').success).toBe(true);
    });

    it('rejects an arbitrary string', () => {
      expect(CursorKindSchema.safeParse('something_else').success).toBe(false);
    });
  });

  describe('CursorSchema', () => {
    const validCursor = {
      kind: 'ledger' as const,
      value: '1000',
      updatedAt: new Date('2025-06-01T12:00:00.000Z').toISOString(),
      ledgerSequence: 1000,
    };

    it('accepts a valid cursor object', () => {
      expect(CursorSchema.safeParse(validCursor).success).toBe(true);
    });

    it('rejects an updatedAt that is not an ISO datetime string', () => {
      const result = CursorSchema.safeParse({ ...validCursor, updatedAt: '2025-06-01' });
      expect(result.success).toBe(false);
    });

    it('rejects an empty value', () => {
      const result = CursorSchema.safeParse({ ...validCursor, value: '' });
      expect(result.success).toBe(false);
    });
  });

  describe('CursorStateSchema', () => {
    const validCursor = {
      kind: 'paging_token' as const,
      value: '4398046511104',
      updatedAt: new Date('2025-06-01T12:00:00.000Z').toISOString(),
      ledgerSequence: 1000,
    };
    const validState = {
      monitorId: 'monitor-1',
      cursor: validCursor,
      advanceCount: 5,
      allowUnsafeRollback: false,
    };

    it('accepts a valid cursor state object', () => {
      expect(CursorStateSchema.safeParse(validState).success).toBe(true);
    });

    it('rejects an empty monitorId', () => {
      const result = CursorStateSchema.safeParse({ ...validState, monitorId: '' });
      expect(result.success).toBe(false);
    });

    it('rejects an invalid nested cursor', () => {
      const result = CursorStateSchema.safeParse({
        ...validState,
        cursor: { ...validCursor, updatedAt: 'not-a-date' },
      });
      expect(result.success).toBe(false);
    });
  });

  describe('CursorCheckpointSchema', () => {
    const validCursor = {
      kind: 'event_sequence' as const,
      value: '42',
      updatedAt: new Date('2025-06-01T12:00:00.000Z').toISOString(),
      ledgerSequence: 1000,
    };
    const validCheckpoint = {
      monitorId: 'monitor-1',
      cursor: validCursor,
      checkpointedAt: new Date('2025-06-01T12:05:00.000Z').toISOString(),
    };

    it('accepts a valid checkpoint object', () => {
      expect(CursorCheckpointSchema.safeParse(validCheckpoint).success).toBe(true);
    });

    it('rejects an invalid checkpointedAt', () => {
      const result = CursorCheckpointSchema.safeParse({
        ...validCheckpoint,
        checkpointedAt: 'not-a-date',
      });
      expect(result.success).toBe(false);
    });

    it('rejects an empty monitorId', () => {
      const result = CursorCheckpointSchema.safeParse({ ...validCheckpoint, monitorId: '' });
      expect(result.success).toBe(false);
    });
  });
});

describe('validation/event', () => {
  describe('SorobanEventTypeSchema', () => {
    it('accepts contract, system and diagnostic', () => {
      expect(SorobanEventTypeSchema.safeParse('contract').success).toBe(true);
      expect(SorobanEventTypeSchema.safeParse('system').success).toBe(true);
      expect(SorobanEventTypeSchema.safeParse('diagnostic').success).toBe(true);
    });

    it('rejects other strings', () => {
      expect(SorobanEventTypeSchema.safeParse('custom').success).toBe(false);
    });
  });

  describe('SorobanEventSchema', () => {
    const validEvent = {
      id: 'evt-1',
      contractId: VALID_CONTRACT_ID,
      ledgerSequence: 1000,
      ledgerClosedAt: 1_700_000_000,
      txHash: VALID_TX_HASH,
      type: 'contract' as const,
      topics: ['transfer'],
      value: 'some-serialized-value',
      eventIndex: 0,
    };

    it('accepts a valid Soroban event object', () => {
      expect(SorobanEventSchema.safeParse(validEvent).success).toBe(true);
    });

    it('rejects a txHash of the wrong length', () => {
      const result = SorobanEventSchema.safeParse({ ...validEvent, txHash: 'abc' });
      expect(result.success).toBe(false);
    });

    it('rejects a negative eventIndex', () => {
      const result = SorobanEventSchema.safeParse({ ...validEvent, eventIndex: -1 });
      expect(result.success).toBe(false);
    });
  });

  describe('HorizonOperationEventSchema', () => {
    const validOperationEvent = {
      pagingToken: '4398046511104',
      ledgerSequence: 1000,
      ledgerClosedAt: 1_700_000_000,
      txHash: VALID_TX_HASH,
      operationType: 'payment',
      sourceAccount: VALID_ACCOUNT_ID,
      transactionSuccessful: true,
      fields: { amount: '100.0000000' },
    };

    it('accepts a valid Horizon operation event object', () => {
      expect(HorizonOperationEventSchema.safeParse(validOperationEvent).success).toBe(true);
    });

    it('rejects a txHash of the wrong length', () => {
      const result = HorizonOperationEventSchema.safeParse({
        ...validOperationEvent,
        txHash: 'too-short',
      });
      expect(result.success).toBe(false);
    });

    it('rejects a non-positive ledgerSequence', () => {
      const result = HorizonOperationEventSchema.safeParse({
        ...validOperationEvent,
        ledgerSequence: 0,
      });
      expect(result.success).toBe(false);
    });
  });
});
