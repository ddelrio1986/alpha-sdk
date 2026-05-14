/**
 * @module models/contract
 * @description Domain types for Soroban smart contracts.
 */

/** A Soroban contract ID (C... address). */
export type ContractId = string;

/** Describes a deployed Soroban contract being monitored. */
export interface ContractDescriptor {
  /** Soroban contract address. */
  readonly contractId: ContractId;
  /** Optional human-readable label for logging/display. */
  readonly label?: string | undefined;
  /** Optional list of topic filters to narrow event subscriptions. */
  readonly topicFilters?: readonly string[] | undefined;
}

/** The state of a contract monitor's subscription. */
export type ContractMonitorStatus = 'idle' | 'polling' | 'paused' | 'stopped' | 'error';
