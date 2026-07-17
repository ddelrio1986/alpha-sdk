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
  /** Latest ledger sequence known to the RPC node. */
  readonly latestLedger: number;
  /** ISO-8601 close time of the latest ledger. */
  readonly latestLedgerCloseTime: string;
  /** Oldest ledger sequence retained by the RPC node. */
  readonly oldestLedger: number;
  /** ISO-8601 close time of the oldest retained ledger. */
  readonly oldestLedgerCloseTime: string;
  /** Current protocol version reported by the RPC node. */
  readonly protocolVersion: number;
}
