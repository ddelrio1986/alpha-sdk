/**
 * @module parsers/horizonOperation
 * @description Parse raw Horizon operation records into typed HorizonOperationEvent objects.
 */

import type { HorizonOperationEvent } from '../models/event.js';
import { isoToUnix } from '../utils/time.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';

/** Minimal raw Horizon operation shape. */
interface RawHorizonOperation {
  paging_token: string;
  transaction_hash: string;
  created_at: string;
  type: string;
  source_account: string;
  transaction_successful: boolean;
  // The ledger field is synthesised from the paging_token
  [key: string]: unknown;
}

/**
 * Derive the approximate ledger sequence from a Horizon paging token.
 * Paging tokens encode as: ledgerSequence * 4294967296 + txOrder * 100 + opOrder
 * This extracts the ledger component.
 */
function ledgerFromPagingToken(token: string): number {
  const numeric = BigInt(token);
  return Number(numeric >> 32n);
}

/**
 * Parse a raw Horizon operation record into a `HorizonOperationEvent`.
 *
 * @throws {PulseerSdkError} if the record is missing required fields (paging_token, type).
 */
export function parseHorizonOperation(raw: unknown): HorizonOperationEvent {
  const r = raw as RawHorizonOperation;

  if (typeof r?.paging_token !== 'string' || typeof r?.type !== 'string') {
    throw new PulseerSdkError(
      ErrorCode.PARSE_ERROR,
      'Horizon operation record is missing required fields (paging_token, type)',
      { context: { raw } },
    );
  }

  // Extract operation-specific fields (everything except well-known meta fields)
  const metaKeys = new Set([
    'paging_token', 'transaction_hash', 'created_at', 'type',
    'source_account', 'transaction_successful', 'id', 'links',
  ]);
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) {
    if (!metaKeys.has(k)) fields[k] = v;
  }

  return {
    pagingToken: r.paging_token,
    ledgerSequence: ledgerFromPagingToken(r.paging_token),
    ledgerClosedAt: isoToUnix(r.created_at),
    txHash: r.transaction_hash ?? '',
    operationType: r.type,
    sourceAccount: r.source_account ?? '',
    transactionSuccessful: r.transaction_successful ?? false,
    fields,
  };
}
