/**
 * @module parsers/ledger
 * @description Parse raw Horizon ledger records into typed LedgerHeader objects.
 */

import type { LedgerHeader } from '../models/ledger.js';
import { isoToUnix } from '../utils/time.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';

/** Minimal shape of a Horizon ledger record (subset of the full API response). */
interface RawHorizonLedger {
  sequence: number;
  hash: string;
  prev_hash: string;
  closed_at: string;
  transaction_count: number;
  operation_count: number;
  failed_transaction_count: number;
  base_fee_in_stroops: number;
  base_reserve_in_stroops: number;
}

/**
 * Parse a raw Horizon ledger record into a typed `LedgerHeader`.
 * Throws `PulseerSdkError(PARSE_ERROR)` if required fields are missing.
 */
export function parseLedger(raw: unknown): LedgerHeader {
  const r = raw as RawHorizonLedger;

  if (typeof r?.sequence !== 'number' || typeof r?.hash !== 'string') {
    throw new PulseerSdkError(
      ErrorCode.PARSE_ERROR,
      'Ledger record is missing required fields (sequence, hash)',
      { context: { raw } },
    );
  }

  return {
    sequence: r.sequence,
    hash: r.hash,
    previousHash: r.prev_hash ?? '',
    closedAt: isoToUnix(r.closed_at),
    closedAtIso: r.closed_at,
    transactionCount: r.transaction_count ?? 0,
    operationCount: r.operation_count ?? 0,
    failedTransactionCount: r.failed_transaction_count ?? 0,
    baseFeeInStroops: r.base_fee_in_stroops ?? 100,
    baseReserveInStroops: r.base_reserve_in_stroops ?? 5_000_000,
  };
}
