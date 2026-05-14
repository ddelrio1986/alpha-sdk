/**
 * @module parsers/horizonTransaction
 * @description Parse raw Horizon transaction records into typed TransactionRecord objects.
 */

import type { TransactionRecord } from '../models/transaction.js';
import { isoToUnix } from '../utils/time.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';

/** Minimal raw Horizon transaction shape. */
interface RawHorizonTransaction {
  hash: string;
  ledger: number;
  created_at: string;
  source_account: string;
  source_account_sequence: string;
  successful: boolean;
  fee_charged: string;
  max_fee: string;
  operation_count: number;
  paging_token: string;
  memo_type?: string;
  memo?: string;
  result_code?: string;
}

/**
 * Parse a raw Horizon transaction record into a `TransactionRecord`.
 * Throws `PulseerSdkError(PARSE_ERROR)` on missing required fields.
 */
export function parseHorizonTransaction(raw: unknown): TransactionRecord {
  const r = raw as RawHorizonTransaction;

  if (typeof r?.hash !== 'string' || typeof r?.ledger !== 'number') {
    throw new PulseerSdkError(
      ErrorCode.PARSE_ERROR,
      'Horizon transaction record is missing required fields (hash, ledger)',
      { context: { raw } },
    );
  }

  return {
    hash: r.hash,
    ledgerSequence: r.ledger,
    ledgerClosedAt: isoToUnix(r.created_at),
    ledgerClosedAtIso: r.created_at,
    sourceAccount: r.source_account,
    sourceAccountSequence: r.source_account_sequence ?? '0',
    successful: r.successful ?? false,
    feeCharged: r.fee_charged ?? '0',
    maxFee: r.max_fee ?? '0',
    operationCount: r.operation_count ?? 0,
    resultCode: r.result_code ?? (r.successful ? 'tx_success' : 'tx_failed'),
    pagingToken: r.paging_token ?? '',
    memoType: r.memo_type ?? null,
    memo: r.memo ?? null,
  };
}
