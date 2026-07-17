/**
 * @module validation/account
 * @description Zod schemas for account-related types.
 */

import { z } from 'zod';

/** Validates a Stellar account ID (G... 56-character base32 public key). */
export const AccountIdSchema = z
  .string()
  .length(56)
  .startsWith('G')
  .describe('Stellar account public key (G...)');

/** Validates a single asset balance line entry held by a Stellar account. */
export const AccountBalanceSchema = z.object({
  assetCode: z.string().min(1).max(12),
  assetIssuer: z.string(),
  balance: z.string().regex(/^\d+(\.\d+)?$/, 'Must be a decimal string'),
  isNative: z.boolean(),
});

/** Validates a point-in-time snapshot of a Stellar account's balances and ledger state. */
export const AccountSnapshotSchema = z.object({
  accountId: AccountIdSchema,
  ledgerSequence: z.number().int().positive(),
  ledgerClosedAt: z.number().int().positive(),
  balances: z.array(AccountBalanceSchema),
  sequenceNumber: z.string(),
  subentryCount: z.number().int().nonnegative(),
});

/** Validates a summary of an account's operation and transaction activity over a ledger range. */
export const AccountActivityRecordSchema = z.object({
  accountId: AccountIdSchema,
  fromLedger: z.number().int().positive(),
  toLedger: z.number().int().positive(),
  operationCount: z.number().int().nonnegative(),
  transactionCount: z.number().int().nonnegative(),
  failedTransactionCount: z.number().int().nonnegative(),
});

/** Pre-parse input type accepted by {@link AccountIdSchema}. */
export type AccountIdInput = z.input<typeof AccountIdSchema>;
/** Pre-parse input type accepted by {@link AccountSnapshotSchema}. */
export type AccountSnapshotInput = z.input<typeof AccountSnapshotSchema>;
