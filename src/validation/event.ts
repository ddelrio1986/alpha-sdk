/**
 * @module validation/event
 * @description Zod schemas for normalised event types.
 */

import { z } from 'zod';

/** Validates the category of a Soroban event: contract-emitted, system, or diagnostic. */
export const SorobanEventTypeSchema = z.enum(['contract', 'system', 'diagnostic']);

/** Validates a normalised Soroban contract event, including its topics, value, and ledger position. */
export const SorobanEventSchema = z.object({
  id: z.string().min(1),
  contractId: z.string(),
  ledgerSequence: z.number().int().positive(),
  ledgerClosedAt: z.number().int().positive(),
  txHash: z.string().length(64),
  type: SorobanEventTypeSchema,
  topics: z.array(z.string()),
  value: z.string(),
  eventIndex: z.number().int().nonnegative(),
});

/** Validates a normalised Horizon operation event, including its source account and success outcome. */
export const HorizonOperationEventSchema = z.object({
  pagingToken: z.string(),
  ledgerSequence: z.number().int().positive(),
  ledgerClosedAt: z.number().int().positive(),
  txHash: z.string().length(64),
  operationType: z.string(),
  sourceAccount: z.string(),
  transactionSuccessful: z.boolean(),
  fields: z.record(z.unknown()),
});

/** Pre-parse input type accepted by {@link SorobanEventSchema}. */
export type SorobanEventInput = z.input<typeof SorobanEventSchema>;
