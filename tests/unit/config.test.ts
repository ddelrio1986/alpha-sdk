/**
 * @group unit
 * Tests for env config loader and client config validation.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { loadEnvConfig } from '../../src/config/env.js';
import { ClientConfigSchema } from '../../src/validation/client.js';

describe('loadEnvConfig', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('returns default network when not set', () => {
    delete process.env['PULSEER_NETWORK'];
    const config = loadEnvConfig();
    expect(config.network).toBe('testnet');
  });

  it('parses PULSEER_NETWORK correctly', () => {
    process.env['PULSEER_NETWORK'] = 'mainnet';
    const config = loadEnvConfig();
    expect(config.network).toBe('mainnet');
  });

  it('falls back to default for invalid network', () => {
    process.env['PULSEER_NETWORK'] = 'invalidnet';
    const config = loadEnvConfig();
    expect(config.network).toBe('testnet');
  });

  it('parses numeric env vars correctly', () => {
    process.env['PULSEER_POLL_INTERVAL_MS'] = '10000';
    const config = loadEnvConfig();
    expect(config.pollIntervalMs).toBe(10000);
  });

  it('falls back to default for non-numeric poll interval', () => {
    process.env['PULSEER_POLL_INTERVAL_MS'] = 'not-a-number';
    const config = loadEnvConfig();
    expect(config.pollIntervalMs).toBe(5000);
  });
});

describe('ClientConfigSchema', () => {
  it('defaults network to testnet', () => {
    const result = ClientConfigSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.network).toBe('testnet');
  });

  it('rejects invalid network values', () => {
    const result = ClientConfigSchema.safeParse({ network: 'fakenet' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid URL for horizonUrl', () => {
    const result = ClientConfigSchema.safeParse({ horizonUrl: 'not-a-url' });
    expect(result.success).toBe(false);
  });

  it('accepts a valid full configuration', () => {
    const result = ClientConfigSchema.safeParse({
      network: 'mainnet',
      horizonUrl: 'https://horizon.stellar.org',
      sorobanRpcUrl: 'https://rpc.stellar.org',
      pollIntervalMs: 3000,
      maxRetries: 5,
      logLevel: 'warn',
    });
    expect(result.success).toBe(true);
  });
});
