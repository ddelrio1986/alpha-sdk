/**
 * @module models/network
 * @description Domain types for Stellar network metadata.
 */

import type { NetworkId } from '../config/networks.js';

/** Live network status fetched from Horizon or RPC. */
export interface NetworkStatus {
  /** Network identifier. */
  readonly networkId: NetworkId;
  /** Latest closed ledger sequence. */
  readonly latestLedgerSequence: number;
  /** Latest closed ledger hash. */
  readonly latestLedgerHash: string;
  /** Unix timestamp of the latest ledger close. */
  readonly latestLedgerClosedAt: number;
  /** Current protocol version reported by Horizon. */
  readonly protocolVersion: number;
  /** Current base fee in stroops. */
  readonly baseFeeInStroops: number;
}

/** Soroban RPC network info response shape. */
export interface SorobanNetworkInfo {
  readonly latestLedger: number;
  readonly latestLedgerCloseTime: string;
  readonly oldestLedger: number;
  readonly oldestLedgerCloseTime: string;
  readonly protocolVersion: number;
}
