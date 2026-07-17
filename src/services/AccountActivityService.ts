/**
 * @module services/AccountActivityService
 * @description High-level service for fetching and summarising account activity.
 * Aggregates operations and transactions across a ledger window.
 */

import type { HorizonProvider } from '../client/HorizonProvider.js';
import type {
  AccountActivityRecord,
  AccountSnapshot,
} from '../models/account.js';
import type { TransactionRecord } from '../models/transaction.js';
import type { HorizonOperationEvent } from '../models/event.js';
import type { Result } from '../utils/result.js';
import { ok, err } from '../utils/result.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import { isValidAccountId } from '../utils/address.js';
import type pino from 'pino';

/** Query parameters for fetching a Stellar account's activity. */
export interface AccountActivityOptions {
  /** Account to query. */
  readonly accountId: string;
  /** Horizon paging cursor to start from. */
  readonly cursor?: string | undefined;
  /** Maximum operations to fetch per call. */
  readonly limit?: number | undefined;
}

/** Combined account state and recent activity returned by {@link AccountActivityService.fetchActivity}. */
export interface AccountActivityResult {
  /** Current account state as reported by Horizon. */
  readonly snapshot: AccountSnapshot;
  /** Operations fetched for the requested window. */
  readonly operations: HorizonOperationEvent[];
  /** Transactions fetched for the requested window. */
  readonly transactions: TransactionRecord[];
  /** Summarised activity record derived from the fetched operations and transactions. */
  readonly activityRecord: AccountActivityRecord;
}

/**
 * Provides a unified view of account state and recent activity.
 */
export class AccountActivityService {
  private readonly horizon: HorizonProvider;
  private readonly log: pino.Logger;

  /**
   * Constructs a new AccountActivityService instance.
   *
   * @param horizon - Horizon REST API provider used to fetch account state and activity.
   * @param logger - Logger instance; a child logger scoped to this service is derived from it.
   */
  constructor(horizon: HorizonProvider, logger: pino.Logger) {
    this.horizon = horizon;
    this.log = logger.child({ service: 'AccountActivityService' });
  }

  /**
   * Fetch a complete activity snapshot for a Stellar account.
   * Designed to never throw — all failures, including validation errors, are
   * surfaced as an `err` Result for the caller to inspect.
   *
   * @param options - Query parameters (account ID, cursor, limit).
   * @returns A `Result` containing the account snapshot, operations, transactions,
   * and summarised activity record, or an error if validation or fetching failed.
   */
  async fetchActivity(options: AccountActivityOptions): Promise<Result<AccountActivityResult>> {
    if (!isValidAccountId(options.accountId)) {
      return err(
        new PulseerSdkError(ErrorCode.INVALID_ACCOUNT_ID, `Invalid account ID: "${options.accountId}"`),
      );
    }

    try {
      const [snapshot, operations, transactions] = await Promise.all([
        this.horizon.getAccount(options.accountId),
        this.horizon.getAccountOperations(options.accountId, options.cursor, options.limit),
        this.horizon.getAccountTransactions(options.accountId, options.cursor, options.limit),
      ]);

      const failedTxCount = transactions.filter((t) => !t.successful).length;
      const ledgers = operations.map((op) => op.ledgerSequence);
      const fromLedger = ledgers.length ? Math.min(...ledgers) : snapshot.ledgerSequence;
      const toLedger = ledgers.length ? Math.max(...ledgers) : snapshot.ledgerSequence;

      const activityRecord: AccountActivityRecord = {
        accountId: options.accountId,
        fromLedger,
        toLedger,
        operationCount: operations.length,
        transactionCount: transactions.length,
        failedTransactionCount: failedTxCount,
      };

      this.log.info(
        { accountId: options.accountId, opCount: operations.length },
        'Account activity fetched',
      );

      return ok({ snapshot, operations, transactions, activityRecord });
    } catch (e) {
      this.log.error({ err: e, accountId: options.accountId }, 'AccountActivityService.fetchActivity failed');
      return err(e instanceof PulseerSdkError ? e : new PulseerSdkError(
        ErrorCode.HORIZON_REQUEST_FAILED,
        `Failed to fetch activity for ${options.accountId}`,
        {},
        e,
      ));
    }
  }
}
