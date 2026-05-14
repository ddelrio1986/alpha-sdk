/**
 * @group unit
 * Tests for the redact utility — ensures sensitive values are masked.
 */
import { describe, it, expect } from 'vitest';
import { redactObject, redactUrl, redactConfig } from '../../src/utils/redact.js';

describe('redact utils', () => {
  describe('redactObject', () => {
    it('masks known sensitive keys', () => {
      const result = redactObject({ apiKey: 'secret123', name: 'pulseer' });
      expect(result['apiKey']).toBe('[REDACTED]');
      expect(result['name']).toBe('pulseer');
    });

    it('recursively masks nested sensitive keys', () => {
      const result = redactObject({ outer: { privateKey: 'sk-abc', safe: 'value' } });
      const outer = result['outer'] as Record<string, unknown>;
      expect(outer['privateKey']).toBe('[REDACTED]');
      expect(outer['safe']).toBe('value');
    });

    it('does not mutate the original object', () => {
      const input = { apiKey: 'real-key' };
      redactObject(input);
      expect(input.apiKey).toBe('real-key');
    });

    it('leaves non-sensitive fields unchanged', () => {
      const result = redactObject({ network: 'testnet', pollInterval: 5000 });
      expect(result['network']).toBe('testnet');
      expect(result['pollInterval']).toBe(5000);
    });
  });

  describe('redactUrl', () => {
    it('strips credentials from a URL', () => {
      const url = 'https://user:password@horizon.example.com';
      const result = redactUrl(url);
      expect(result).not.toContain('password');
      expect(result).toContain('horizon.example.com');
    });

    it('leaves clean URLs unchanged', () => {
      const url = 'https://horizon-testnet.stellar.org';
      expect(redactUrl(url)).toBe(url);
    });

    it('returns the original string for unparseable input', () => {
      expect(redactUrl('not-a-url')).toBe('not-a-url');
    });
  });

  describe('redactConfig', () => {
    it('redacts sensitive keys and URL credentials', () => {
      const config = {
        horizonUrl: 'https://user:pass@horizon.example.com',
        apiKey: 'my-secret-key',
        network: 'testnet',
      };
      const result = redactConfig(config);
      expect(result['apiKey']).toBe('[REDACTED]');
      expect(result['horizonUrl']).not.toContain('pass');
      expect(result['network']).toBe('testnet');
    });
  });
});
