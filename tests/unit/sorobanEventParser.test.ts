/**
 * @group unit
 * Tests for the Soroban event and contract event parsers.
 */
import { describe, it, expect } from 'vitest';
import { parseSorobanEvent } from '../../src/parsers/sorobanEvent.js';
import { parseContractEvent, filterContractEvents } from '../../src/parsers/contractEvent.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';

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

describe('sorobanEvent parser', () => {
  it('parses a valid raw event', () => {
    const event = parseSorobanEvent(RAW_EVENT);
    expect(event.id).toBe('1000-0-1');
    expect(event.contractId).toBe(RAW_EVENT.contractId);
    expect(event.ledgerSequence).toBe(1000);
    expect(event.type).toBe('contract');
    expect(event.eventIndex).toBe(1);
    expect(event.txHash).toBe('a'.repeat(64));
  });

  it('serialises value to JSON string', () => {
    const event = parseSorobanEvent(RAW_EVENT);
    expect(typeof event.value).toBe('string');
    expect(JSON.parse(event.value)).toEqual({ amount: '1000000000' });
  });

  it('throws PARSE_ERROR on missing required fields', () => {
    expect(() => parseSorobanEvent({ type: 'contract' })).toThrow(PulseerSdkError);
    expect(() => parseSorobanEvent({})).toThrow(PulseerSdkError);
  });

  it('defaults to contract type for unknown event types', () => {
    const event = parseSorobanEvent({ ...RAW_EVENT, type: 'unknown_type' });
    expect(event.type).toBe('contract');
  });
});

describe('contractEvent parser', () => {
  it('passes all events when no filters are set', () => {
    const event = parseContractEvent(RAW_EVENT, []);
    expect(event.passedFilters).toBe(true);
    expect(event.matchedTopics).toHaveLength(0);
  });

  it('passes events that match all topic filters', () => {
    const event = parseContractEvent(RAW_EVENT, ['transfer']);
    expect(event.passedFilters).toBe(true);
    expect(event.matchedTopics).toContain('transfer');
  });

  it('blocks events that fail any topic filter', () => {
    const event = parseContractEvent(RAW_EVENT, ['transfer', 'nonexistent_topic']);
    expect(event.passedFilters).toBe(false);
  });

  describe('filterContractEvents', () => {
    const rawEvents = [RAW_EVENT, { ...RAW_EVENT, contractId: 'OTHER_CONTRACT_ID' }];

    it('filters by contractId', () => {
      const filtered = filterContractEvents(rawEvents, RAW_EVENT.contractId);
      expect(filtered.every((e) => e.contractId === RAW_EVENT.contractId)).toBe(true);
    });

    it('returns empty array when no events match', () => {
      const filtered = filterContractEvents(rawEvents, 'CNOMATCH');
      expect(filtered).toHaveLength(0);
    });
  });
});
