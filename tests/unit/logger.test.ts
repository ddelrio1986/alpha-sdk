/**
 * @group unit
 * Tests for the SDK logger factory and internal logger singleton.
 */
import { describe, it, expect } from 'vitest';
import { createLogger, setInternalLogger, getInternalLogger } from '../../src/utils/logger.js';

describe('logger utils', () => {
  // NOTE: this must run before any other test in this file calls
  // setInternalLogger(), since _sdkLogger is module-level singleton state
  // and this is the only way to observe the lazy-init branch.
  describe('getInternalLogger (before any logger has been set)', () => {
    it('lazily creates a default logger if none was set', () => {
      const logger = getInternalLogger();
      expect(logger).toBeDefined();
      expect(logger.level).toBe('info');
    });
  });

  describe('createLogger', () => {
    it('defaults to info level when no level is given', () => {
      const logger = createLogger();
      expect(logger.level).toBe('info');
    });

    it('creates a logger with the requested level', () => {
      expect(createLogger('debug').level).toBe('debug');
      expect(createLogger('warn').level).toBe('warn');
      expect(createLogger('error').level).toBe('error');
    });

    it('does not throw when constructing with pretty: true', () => {
      expect(() => createLogger('info', true)).not.toThrow();
    });
  });

  describe('setInternalLogger / getInternalLogger', () => {
    it('returns the exact instance passed to setInternalLogger', () => {
      const custom = createLogger('warn');
      setInternalLogger(custom);
      expect(getInternalLogger()).toBe(custom);
    });

    it('returns the same instance on repeated calls once set', () => {
      const custom = createLogger('debug');
      setInternalLogger(custom);
      const first = getInternalLogger();
      const second = getInternalLogger();
      expect(first).toBe(custom);
      expect(second).toBe(custom);
    });

    it('replaces the internal logger when called again', () => {
      const first = createLogger('info');
      const second = createLogger('error');
      setInternalLogger(first);
      expect(getInternalLogger()).toBe(first);
      setInternalLogger(second);
      expect(getInternalLogger()).toBe(second);
    });
  });
});
