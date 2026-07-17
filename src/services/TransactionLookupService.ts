/**
 * @module services/TransactionLookupService
 * @description Resolves and enriches individual Stellar transactions by hash.
 */

import type { HorizonProvider } from '../client/HorizonProvider.js';
import type { TransactionLookupResult } from '../models/transaction.js';
import type { Result } from '../utils/result.js';
import { ok, err } from '../utils/result.js';
import { normaliseHash, isValidHash } from '../utils/hash.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type pino from 'pino';

/**
 * Resolves individual Stellar transactions by hash with Result-wrapped error handling.
 */
export class TransactionLookupService {
  private readonly horizon: HorizonProvider;
  private readonly log: pino.Logger;

  /**
   * Constructs a new TransactionLookupService instance.
   *
   * @param horizon - Horizon REST API provider used to resolve transactions.
   * @param logger - Logger instance; a child logger scoped to this service is derived from it.
   */
  constructor(horizon: HorizonProvider, logger: pino.Logger) {
    this.horizon = horizon;
    this.log = logger.child({ service: 'TransactionLookupService' });
  }

  /**
   * Look up a transaction by its hash.
   * Returns a `Result` — caller decides how to handle failure.
   *
   * @param hash - The transaction hash to look up.
   * @returns A `Result` containing the resolved `TransactionLookupResult`, or an
   * error if the hash is invalid or the transaction could not be found.
   */
  async lookup(hash: string): Promise<Result<TransactionLookupResult>> {
    if (!isValidHash(hash)) {
      return err(
        new PulseerSdkError(ErrorCode.INVALID_TX_HASH, `Invalid transaction hash: "${hash}"`),
      );
    }

    try {
      const normalised = normaliseHash(hash);
      const transaction = await this.horizon.getTransaction(normalised);

      this.log.debug({ hash: normalised, successful: transaction.successful }, 'Transaction resolved');

      return ok({ transaction, enriched: true });
    } catch (e) {
      this.log.warn({ err: e, hash }, 'Transaction lookup failed');
      return err(
        e instanceof PulseerSdkError
          ? e
          : new PulseerSdkError(ErrorCode.HORIZON_REQUEST_FAILED, `Transaction ${hash} not found`, {}, e),
      );
    }
  }

  /**
   * Look up multiple transactions in parallel.
   * Returns an array of Results preserving input order.
   *
   * @param hashes - The transaction hashes to look up.
   * @returns An array of `Result` values, one per input hash, in the same order.
   */
  async lookupMany(hashes: readonly string[]): Promise<Result<TransactionLookupResult>[]> {
    return Promise.all(hashes.map((h) => this.lookup(h)));
  }
}
