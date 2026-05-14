/**
 * @module validation/cursor
 * @description Zod schemas for cursor state validation.
 */

import { z } from 'zod';

export const CursorKindSchema = z.enum(['ledger', 'paging_token', 'event_sequence']);

export const CursorSchema = z.object({
  kind: CursorKindSchema,
  value: z.string().min(1),
  updatedAt: z.string().datetime(),
  ledgerSequence: z.number().int().positive(),
});

export const CursorStateSchema = z.object({
  monitorId: z.string().min(1),
  cursor: CursorSchema,
  advanceCount: z.number().int().nonnegative(),
  allowUnsafeRollback: z.boolean(),
});

export const CursorCheckpointSchema = z.object({
  monitorId: z.string().min(1),
  cursor: CursorSchema,
  checkpointedAt: z.string().datetime(),
});

export type CursorInput = z.input<typeof CursorSchema>;
export type CursorStateInput = z.input<typeof CursorStateSchema>;
