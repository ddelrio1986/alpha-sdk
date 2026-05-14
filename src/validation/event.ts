/**
 * @module validation/event
 * @description Zod schemas for normalised event types.
 */

import { z } from 'zod';

export const SorobanEventTypeSchema = z.enum(['contract', 'system', 'diagnostic']);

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

export type SorobanEventInput = z.input<typeof SorobanEventSchema>;
