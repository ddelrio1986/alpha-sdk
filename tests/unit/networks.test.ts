/**
 * @group unit
 * Tests for built-in Stellar network presets.
 */
import { describe, it, expect } from 'vitest';
import { NETWORK_PRESETS } from '../../src/config/networks.js';

describe('NETWORK_PRESETS', () => {
  it('has exactly the three expected network keys', () => {
    expect(Object.keys(NETWORK_PRESETS).sort()).toEqual(['futurenet', 'mainnet', 'testnet']);
  });

  it('defines a valid mainnet preset', () => {
    const preset = NETWORK_PRESETS.mainnet;
    expect(preset.label).toBe('Stellar Mainnet');
    expect(preset.horizonUrl).toBe('https://horizon.stellar.org');
    expect(preset.sorobanRpcUrl).toBe('https://mainnet.stellar.validationcloud.io/v1/XYZ');
    expect(preset.networkPassphrase).toBe('Public Global Stellar Network ; September 2015');
  });

  it('defines a valid testnet preset', () => {
    const preset = NETWORK_PRESETS.testnet;
    expect(preset.label).toBe('Stellar Testnet');
    expect(preset.horizonUrl).toBe('https://horizon-testnet.stellar.org');
    expect(preset.sorobanRpcUrl).toBe('https://soroban-testnet.stellar.org');
    expect(preset.networkPassphrase).toBe('Test SDF Network ; September 2015');
  });

  it('defines a valid futurenet preset', () => {
    const preset = NETWORK_PRESETS.futurenet;
    expect(preset.label).toBe('Stellar Futurenet');
    expect(preset.horizonUrl).toBe('https://horizon-futurenet.stellar.org');
    expect(preset.sorobanRpcUrl).toBe('https://rpc-futurenet.stellar.org');
    expect(preset.networkPassphrase).toBe('Test SDF Future Network ; October 2022');
  });

  it('has non-empty string values for label, URLs and passphrase on every preset', () => {
    for (const preset of Object.values(NETWORK_PRESETS)) {
      expect(typeof preset.label).toBe('string');
      expect(preset.label.length).toBeGreaterThan(0);
      expect(typeof preset.horizonUrl).toBe('string');
      expect(preset.horizonUrl.length).toBeGreaterThan(0);
      expect(typeof preset.sorobanRpcUrl).toBe('string');
      expect(preset.sorobanRpcUrl.length).toBeGreaterThan(0);
      expect(typeof preset.networkPassphrase).toBe('string');
      expect(preset.networkPassphrase.length).toBeGreaterThan(0);
    }
  });
});
