/**
 * @group unit
 * Tests for address validation utilities.
 */
import { describe, it, expect } from 'vitest';
import { isValidAccountId, isValidContractId, isValidTxHash, truncateAddress } from '../../src/utils/address.js';

describe('address utils', () => {
  describe('isValidAccountId', () => {
    it('returns false for an empty string', () => {
      expect(isValidAccountId('')).toBe(false);
    });

    it('returns false for a non-G prefixed string', () => {
      expect(isValidAccountId('CABC123')).toBe(false);
    });

    it('returns false for a short string', () => {
      expect(isValidAccountId('GABC')).toBe(false);
    });
  });

  describe('isValidContractId', () => {
    it('returns false for non-C prefixed strings', () => {
      expect(isValidContractId('GABC')).toBe(false);
    });
  });

  describe('isValidTxHash', () => {
    it('returns true for a 64-char hex string', () => {
      expect(isValidTxHash('a'.repeat(64))).toBe(true);
    });

    it('returns false for a non-hex string', () => {
      expect(isValidTxHash('z'.repeat(64))).toBe(false);
    });

    it('returns false for wrong length', () => {
      expect(isValidTxHash('abc')).toBe(false);
    });
  });

  describe('truncateAddress', () => {
    it('returns the original string if shorter than prefix + suffix + 3', () => {
      expect(truncateAddress('GABC')).toBe('GABC');
    });

    it('truncates long addresses with ellipsis', () => {
      const addr = 'G' + 'A'.repeat(55);
      const result = truncateAddress(addr);
      expect(result).toMatch(/^G.+\.\.\..{4}$/);
    });
  });
});
