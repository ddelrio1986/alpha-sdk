/**
 * @module validation/client
 * @description Zod schema for PulseerClient configuration validation.
 */

import { z } from 'zod';

const NetworkIdSchema = z.enum(['mainnet', 'testnet', 'futurenet']);
const LogLevelSchema = z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']);

export const ClientConfigSchema = z.object({
  /** Target Stellar network. Defaults to 'testnet'. */
  network: NetworkIdSchema.default('testnet'),
  /** Custom Horizon URL. Overrides the network preset. */
  horizonUrl: z.string().url().optional(),
  /** Custom Soroban RPC URL. Overrides the network preset. */
  sorobanRpcUrl: z.string().url().optional(),
  /** Polling interval in milliseconds. */
  pollIntervalMs: z.number().int().positive().optional(),
  /** Maximum ledger pages per poll cycle. */
  maxLedgerPages: z.number().int().positive().optional(),
  /** Maximum retry attempts. */
  maxRetries: z.number().int().nonnegative().optional(),
  /** Retry base delay in milliseconds. */
  retryBaseDelayMs: z.number().int().positive().optional(),
  /** Maximum ledger age before staleness alert (seconds). */
  maxLedgerAgeSeconds: z.number().int().positive().optional(),
  /** Log level. */
  logLevel: LogLevelSchema.optional(),
});

export type ClientConfigInput = z.input<typeof ClientConfigSchema>;
export type ClientConfig = z.output<typeof ClientConfigSchema>;
