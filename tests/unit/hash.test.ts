/**
 * @group unit
 * Tests for transaction hash and data fingerprint utilities.
 */
import { describe, it, expect } from 'vitest';
import { isValidHash, normaliseHash, shortHash } from '../../src/utils/hash.js';

describe('hash utils', () => {
  describe('isValidHash', () => {
    it('returns true for a valid 64-char lowercase hex string', () => {
      expect(isValidHash('a'.repeat(64))).toBe(true);
    });

    it('returns false for a string shorter than 64 chars', () => {
      expect(isValidHash('a'.repeat(63))).toBe(false);
    });

    it('returns false for a string longer than 64 chars', () => {
      expect(isValidHash('a'.repeat(65))).toBe(false);
    });

    it('returns false for uppercase hex characters', () => {
      expect(isValidHash('A'.repeat(64))).toBe(false);
    });

    it('returns false for non-hex characters', () => {
      expect(isValidHash('z'.repeat(64))).toBe(false);
    });
  });

  describe('normaliseHash', () => {
    it('lowercases a valid mixed-case hash', () => {
      const mixed = 'A'.repeat(32) + 'b'.repeat(32);
      expect(normaliseHash(mixed)).toBe(mixed.toLowerCase());
    });

    it('is a no-op for an already-lowercase valid hash', () => {
      const hash = 'f'.repeat(64);
      expect(normaliseHash(hash)).toBe(hash);
    });

    it('throws RangeError for an invalid length', () => {
      expect(() => normaliseHash('abc123')).toThrow(RangeError);
    });

    it('throws RangeError for non-hex characters', () => {
      expect(() => normaliseHash('z'.repeat(64))).toThrow(RangeError);
    });
  });

  describe('shortHash', () => {
    it('returns the first 8 chars lowercased', () => {
      const hash = 'ABCDEF12' + '0'.repeat(56);
      expect(shortHash(hash)).toBe('abcdef12');
    });

    it('returns the whole string lowercased when shorter than 8 chars', () => {
      expect(shortHash('ABC')).toBe('abc');
    });
  });
});
