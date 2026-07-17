/**
 * @module validation/contract
 * @description Zod schemas for contract-related types.
 */

import { z } from 'zod';

/** Validates a Soroban contract ID (C... 56-character base32 address). */
export const ContractIdSchema = z
  .string()
  .length(56)
  .startsWith('C')
  .describe('Soroban contract address (C...)');

/** Validates a monitored contract entry: its ID plus an optional label and topic filters. */
export const ContractDescriptorSchema = z.object({
  contractId: ContractIdSchema,
  label: z.string().optional(),
  topicFilters: z.array(z.string()).optional(),
});

/** Pre-parse input type accepted by {@link ContractIdSchema}. */
export type ContractIdInput = z.input<typeof ContractIdSchema>;
