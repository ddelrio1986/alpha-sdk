/**
 * @module validation/cursor
 * @description Zod schemas for cursor state validation.
 */

import { z } from 'zod';

/** Validates the kind of pagination marker a cursor holds (ledger number, Horizon paging token, or Soroban event sequence). */
export const CursorKindSchema = z.enum(['ledger', 'paging_token', 'event_sequence']);

/** Validates a single resumption cursor: what kind of marker it is, its value, and the ledger it was captured at. */
export const CursorSchema = z.object({
  kind: CursorKindSchema,
  value: z.string().min(1),
  updatedAt: z.string().datetime(),
  ledgerSequence: z.number().int().positive(),
});

/** Validates a monitor's persisted cursor state, including how many times it has advanced and its rollback policy. */
export const CursorStateSchema = z.object({
  monitorId: z.string().min(1),
  cursor: CursorSchema,
  advanceCount: z.number().int().nonnegative(),
  allowUnsafeRollback: z.boolean(),
});

/** Validates a durable checkpoint of a monitor's cursor at a specific point in time, for recovery after a restart. */
export const CursorCheckpointSchema = z.object({
  monitorId: z.string().min(1),
  cursor: CursorSchema,
  checkpointedAt: z.string().datetime(),
});

/** Pre-parse input type accepted by {@link CursorSchema}. */
export type CursorInput = z.input<typeof CursorSchema>;
/** Pre-parse input type accepted by {@link CursorStateSchema}. */
export type CursorStateInput = z.input<typeof CursorStateSchema>;
