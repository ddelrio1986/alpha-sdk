/**
 * @group unit
 * Tests for the amount utility (BigInt XLM/stroops conversions).
 */
import { describe, it, expect } from 'vitest';
import {
  xlmToStroops,
  stroopsToXlm,
  compareXlm,
  exceedsThreshold,
  addXlm,
} from '../../src/utils/amount.js';

describe('amount utils', () => {
  describe('xlmToStroops', () => {
    it('converts whole XLM correctly', () => {
      expect(xlmToStroops('1.0000000')).toBe(10_000_000n);
      expect(xlmToStroops('100.0000000')).toBe(1_000_000_000n);
    });

    it('converts fractional XLM correctly', () => {
      expect(xlmToStroops('0.0000001')).toBe(1n);
      expect(xlmToStroops('1.5000000')).toBe(15_000_000n);
    });

    it('handles XLM without decimal', () => {
      expect(xlmToStroops('50')).toBe(500_000_000n);
    });

    it('throws on invalid string', () => {
      expect(() => xlmToStroops('abc')).toThrow(RangeError);
      expect(() => xlmToStroops('-1.0')).toThrow(RangeError);
    });
  });

  describe('stroopsToXlm', () => {
    it('converts stroops back to XLM string', () => {
      expect(stroopsToXlm(10_000_000n)).toBe('1.0000000');
      expect(stroopsToXlm(1n)).toBe('0.0000001');
      expect(stroopsToXlm(0n)).toBe('0.0000000');
    });

    it('handles negative stroops', () => {
      expect(stroopsToXlm(-10_000_000n)).toBe('-1.0000000');
    });
  });

  describe('compareXlm', () => {
    it('returns 0 for equal amounts', () => {
      expect(compareXlm('1.0000000', '1.0000000')).toBe(0);
    });

    it('returns negative when a < b', () => {
      expect(compareXlm('0.5000000', '1.0000000')).toBeLessThan(0);
    });

    it('returns positive when a > b', () => {
      expect(compareXlm('2.0000000', '1.0000000')).toBeGreaterThan(0);
    });
  });

  describe('exceedsThreshold', () => {
    it('returns true when amount exceeds threshold', () => {
      expect(exceedsThreshold('101.0000000', 1_000_000_000n)).toBe(true);
    });

    it('returns false when amount is below threshold', () => {
      expect(exceedsThreshold('99.0000000', 1_000_000_000n)).toBe(false);
    });

    it('returns false when amount equals threshold', () => {
      expect(exceedsThreshold('100.0000000', 1_000_000_000n)).toBe(false);
    });
  });

  describe('addXlm', () => {
    it('adds two XLM amounts correctly', () => {
      expect(addXlm('1.0000000', '2.0000000')).toBe('3.0000000');
      expect(addXlm('0.0000001', '0.0000001')).toBe('0.0000002');
    });
  });
});
