/**
 * @group unit
 * Tests for the ledger and Horizon transaction parsers.
 */
import { describe, it, expect } from 'vitest';
import { parseLedger } from '../../src/parsers/ledger.js';
import { parseHorizonTransaction } from '../../src/parsers/horizonTransaction.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';

const RAW_LEDGER = {
  sequence: 1000,
  hash: 'b'.repeat(64),
  prev_hash: 'c'.repeat(64),
  closed_at: '2025-06-01T12:00:00.000Z',
  transaction_count: 10,
  operation_count: 20,
  failed_transaction_count: 1,
  base_fee_in_stroops: 100,
  base_reserve_in_stroops: 5_000_000,
};

const RAW_TX = {
  hash: 'a'.repeat(64),
  ledger: 1000,
  created_at: '2025-06-01T12:00:00.000Z',
  source_account: 'GABC123',
  source_account_sequence: '1000',
  successful: true,
  fee_charged: '100',
  max_fee: '100',
  operation_count: 1,
  paging_token: '4398046511104',
  result_code: 'tx_success',
};

describe('parseLedger', () => {
  it('parses a valid raw ledger record', () => {
    const ledger = parseLedger(RAW_LEDGER);
    expect(ledger.sequence).toBe(1000);
    expect(ledger.transactionCount).toBe(10);
    expect(ledger.failedTransactionCount).toBe(1);
    expect(ledger.closedAtIso).toBe('2025-06-01T12:00:00.000Z');
    expect(typeof ledger.closedAt).toBe('number');
  });

  it('throws PARSE_ERROR on missing sequence or hash', () => {
    expect(() => parseLedger({ hash: 'abc' })).toThrow(PulseerSdkError);
    expect(() => parseLedger({})).toThrow(PulseerSdkError);
  });
});

describe('parseHorizonTransaction', () => {
  it('parses a valid raw transaction record', () => {
    const tx = parseHorizonTransaction(RAW_TX);
    expect(tx.hash).toBe('a'.repeat(64));
    expect(tx.ledgerSequence).toBe(1000);
    expect(tx.successful).toBe(true);
    expect(tx.feeCharged).toBe('100');
    expect(tx.memoType).toBeNull();
  });

  it('throws PARSE_ERROR on missing hash or ledger', () => {
    expect(() => parseHorizonTransaction({ ledger: 1000 })).toThrow(PulseerSdkError);
    expect(() => parseHorizonTransaction({ hash: 'abc' })).toThrow(PulseerSdkError);
  });

  it('handles optional memo fields gracefully', () => {
    const tx = parseHorizonTransaction({ ...RAW_TX, memo_type: 'text', memo: 'hello' });
    expect(tx.memoType).toBe('text');
    expect(tx.memo).toBe('hello');
  });
});
