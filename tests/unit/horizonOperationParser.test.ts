/**
 * @group unit
 * Tests for the Horizon operation record parser.
 */
import { describe, it, expect } from 'vitest';
import { parseHorizonOperation } from '../../src/parsers/horizonOperation.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';

// paging_token encodes ledgerSequence in the high bits: ledgerSeq << 32
const PAGING_TOKEN = (1000n << 32n).toString();

const RAW_OPERATION = {
  paging_token: PAGING_TOKEN,
  transaction_hash: 'a'.repeat(64),
  created_at: '2025-06-01T12:00:00.000Z',
  type: 'payment',
  source_account: 'GABC123',
  transaction_successful: true,
  amount: '100.0000000',
  id: '98765',
};

function omit(obj: Record<string, unknown>, key: string): Record<string, unknown> {
  const clone = { ...obj };
  delete clone[key];
  return clone;
}

describe('parseHorizonOperation', () => {
  it('parses a valid raw operation record', () => {
    const event = parseHorizonOperation(RAW_OPERATION);

    expect(event.pagingToken).toBe(PAGING_TOKEN);
    expect(event.ledgerSequence).toBe(1000);
    expect(event.txHash).toBe('a'.repeat(64));
    expect(event.operationType).toBe('payment');
    expect(event.sourceAccount).toBe('GABC123');
    expect(event.transactionSuccessful).toBe(true);
    expect(typeof event.ledgerClosedAt).toBe('number');
  });

  it('derives ledgerSequence from the paging token via ledgerSeq << 32', () => {
    const token = (2_500n << 32n).toString();
    const event = parseHorizonOperation({ ...RAW_OPERATION, paging_token: token });
    expect(event.ledgerSequence).toBe(2500);
  });

  it('places only non-meta fields into the fields object', () => {
    const event = parseHorizonOperation(RAW_OPERATION);

    expect(event.fields).toEqual({ amount: '100.0000000' });
    expect(event.fields).not.toHaveProperty('paging_token');
    expect(event.fields).not.toHaveProperty('transaction_hash');
    expect(event.fields).not.toHaveProperty('created_at');
    expect(event.fields).not.toHaveProperty('type');
    expect(event.fields).not.toHaveProperty('source_account');
    expect(event.fields).not.toHaveProperty('transaction_successful');
    expect(event.fields).not.toHaveProperty('id');
  });

  it('throws a PulseerSdkError with code PARSE_ERROR when paging_token is missing', () => {
    const raw = omit(RAW_OPERATION, 'paging_token');
    expect(() => parseHorizonOperation(raw)).toThrow(PulseerSdkError);

    let thrown: unknown;
    try {
      parseHorizonOperation(raw);
    } catch (err) {
      thrown = err;
    }
    expect(PulseerSdkError.is(thrown)).toBe(true);
    expect((thrown as PulseerSdkError).code).toBe(ErrorCode.PARSE_ERROR);
  });

  it('throws a PulseerSdkError with code PARSE_ERROR when type is missing', () => {
    const raw = omit(RAW_OPERATION, 'type');
    expect(() => parseHorizonOperation(raw)).toThrow(PulseerSdkError);

    let thrown: unknown;
    try {
      parseHorizonOperation(raw);
    } catch (err) {
      thrown = err;
    }
    expect(PulseerSdkError.is(thrown)).toBe(true);
    expect((thrown as PulseerSdkError).code).toBe(ErrorCode.PARSE_ERROR);
  });

  it('defaults txHash, sourceAccount and transactionSuccessful when omitted', () => {
    const raw = omit(
      omit(omit(RAW_OPERATION, 'transaction_hash'), 'source_account'),
      'transaction_successful',
    );
    const event = parseHorizonOperation(raw);

    expect(event.txHash).toBe('');
    expect(event.sourceAccount).toBe('');
    expect(event.transactionSuccessful).toBe(false);
  });
});
