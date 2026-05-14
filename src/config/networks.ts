/**
 * @module config/networks
 * @description Stellar network presets for Horizon and Soroban RPC endpoints.
 */

/** Known Stellar network identifiers. */
export type NetworkId = 'mainnet' | 'testnet' | 'futurenet';

/** Network endpoint configuration. */
export interface NetworkPreset {
  /** Human-readable network label. */
  readonly label: string;
  /** Horizon REST API base URL. */
  readonly horizonUrl: string;
  /** Soroban JSON-RPC endpoint URL. */
  readonly sorobanRpcUrl: string;
  /** Stellar network passphrase. */
  readonly networkPassphrase: string;
}

/** Built-in network presets. Custom URLs override these at client init. */
export const NETWORK_PRESETS: Readonly<Record<NetworkId, NetworkPreset>> = {
  mainnet: {
    label: 'Stellar Mainnet',
    horizonUrl: 'https://horizon.stellar.org',
    sorobanRpcUrl: 'https://mainnet.stellar.validationcloud.io/v1/XYZ',
    networkPassphrase: 'Public Global Stellar Network ; September 2015',
  },
  testnet: {
    label: 'Stellar Testnet',
    horizonUrl: 'https://horizon-testnet.stellar.org',
    sorobanRpcUrl: 'https://soroban-testnet.stellar.org',
    networkPassphrase: 'Test SDF Network ; September 2015',
  },
  futurenet: {
    label: 'Stellar Futurenet',
    horizonUrl: 'https://horizon-futurenet.stellar.org',
    sorobanRpcUrl: 'https://rpc-futurenet.stellar.org',
    networkPassphrase: 'Test SDF Future Network ; October 2022',
  },
};
