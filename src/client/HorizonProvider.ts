/**
 * @module client/HorizonProvider
 * @description Typed wrapper around the Horizon REST API.
 * All methods are read-only. No signing or submission logic exists here.
 */

import { Horizon } from '@stellar/stellar-sdk';
import type { LedgerHeader } from '../models/ledger.js';
import type { TransactionRecord } from '../models/transaction.js';
import type { HorizonOperationEvent } from '../models/event.js';
import type { AccountSnapshot } from '../models/account.js';
import { parseLedger } from '../parsers/ledger.js';
import { parseHorizonTransaction } from '../parsers/horizonTransaction.js';
import { parseHorizonOperation } from '../parsers/horizonOperation.js';
import { withRetry } from '../utils/retry.js';
import { isoToUnix } from '../utils/time.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type pino from 'pino';

/** Configuration options for {@link HorizonProvider}. */
export interface HorizonProviderOptions {
  /** Base URL of the Horizon REST API endpoint to query. */
  readonly horizonUrl: string;
  /** Maximum number of retry attempts for failed requests. Defaults to 3. */
  readonly maxRetries?: number | undefined;
  /** Logger instance used for structured logging within the provider. */
  readonly logger: pino.Logger;
}

/**
 * Provides typed, retry-backed access to Horizon REST endpoints.
 *
 * @example
 * ```ts
 * const provider = new HorizonProvider({ horizonUrl: 'https://horizon-testnet.stellar.org', logger });
 * const ledger = await provider.getLatestLedger();
 * ```
 */
export class HorizonProvider {
  private readonly server: Horizon.Server;
  private readonly log: pino.Logger;
  private readonly maxRetries: number;

  constructor(options: HorizonProviderOptions) {
    this.server = new Horizon.Server(options.horizonUrl, { allowHttp: false });
    this.log = options.logger.child({ component: 'HorizonProvider' });
    this.maxRetries = options.maxRetries ?? 3;
  }

  /**
   * Fetch the latest closed ledger header.
   *
   * @returns The most recently closed ledger header.
   * @throws {PulseerSdkError} if Horizon returns no ledger records.
   */
  async getLatestLedger(): Promise<LedgerHeader> {
    return withRetry(async () => {
      const record = await this.server.ledgers().order('desc').limit(1).call();
      const raw = record.records[0];
      if (!raw) {
        throw new PulseerSdkError(ErrorCode.HORIZON_REQUEST_FAILED, 'No ledger records returned');
      }
      return parseLedger(raw);
    }, { maxAttempts: this.maxRetries });
  }

  /**
   * Fetch a ledger by sequence number.
   *
   * @param sequence - The ledger sequence number to fetch.
   * @returns The ledger header for the requested sequence.
   */
  async getLedger(sequence: number): Promise<LedgerHeader> {
    return withRetry(async () => {
      const raw = await this.server.ledgers().ledger(sequence).call();
      return parseLedger(raw);
    }, { maxAttempts: this.maxRetries });
  }

  /**
   * Fetch an account snapshot by account ID.
   * Combines the account's current balances with the latest ledger for context.
   *
   * @param accountId - The Stellar account ID (public key) to fetch.
   * @returns A snapshot of the account's balances and sequence number, anchored to the latest ledger.
   */
  async getAccount(accountId: string): Promise<AccountSnapshot> {
    return withRetry(async () => {
      const record = await this.server.accounts().accountId(accountId).call();
      const latestLedger = await this.getLatestLedger();

      const balances = (record.balances as Horizon.HorizonApi.BalanceLine[]).map((b) => ({
        assetCode: b.asset_type === 'native' ? 'XLM' : (b as Horizon.HorizonApi.BalanceLineAsset).asset_code,
        assetIssuer: b.asset_type === 'native' ? 'native' : (b as Horizon.HorizonApi.BalanceLineAsset).asset_issuer,
        balance: b.balance,
        isNative: b.asset_type === 'native',
      }));

      return {
        accountId: record.id,
        ledgerSequence: latestLedger.sequence,
        ledgerClosedAt: latestLedger.closedAt,
        balances,
        sequenceNumber: record.sequence,
        subentryCount: record.subentry_count,
      };
    }, { maxAttempts: this.maxRetries });
  }

  /**
   * Fetch transactions for an account, paginated from a cursor.
   *
   * @param accountId - The Stellar account ID to fetch transactions for.
   * @param cursor - Optional paging token to resume from a prior page.
   * @param limit - Maximum number of transactions to return. Defaults to 200.
   * @returns Transactions for the account, ordered oldest to newest.
   */
  async getAccountTransactions(
    accountId: string,
    cursor?: string,
    limit = 200,
  ): Promise<TransactionRecord[]> {
    return withRetry(async () => {
      let builder = this.server
        .transactions()
        .forAccount(accountId)
        .order('asc')
        .limit(limit)
        .includeFailed(true);

      if (cursor) builder = builder.cursor(cursor);

      const result = await builder.call();
      return result.records.map(parseHorizonTransaction);
    }, { maxAttempts: this.maxRetries });
  }

  /**
   * Fetch operations for an account, paginated from a cursor.
   *
   * @param accountId - The Stellar account ID to fetch operations for.
   * @param cursor - Optional paging token to resume from a prior page.
   * @param limit - Maximum number of operations to return. Defaults to 200.
   * @returns Operations for the account, ordered oldest to newest.
   */
  async getAccountOperations(
    accountId: string,
    cursor?: string,
    limit = 200,
  ): Promise<HorizonOperationEvent[]> {
    return withRetry(async () => {
      let builder = this.server
        .operations()
        .forAccount(accountId)
        .order('asc')
        .limit(limit)
        .includeFailed(true);

      if (cursor) builder = builder.cursor(cursor);

      const result = await builder.call();
      return result.records.map(parseHorizonOperation);
    }, { maxAttempts: this.maxRetries });
  }

  /**
   * Fetch a single transaction by hash.
   *
   * @param hash - The transaction hash to look up.
   * @returns The parsed transaction record.
   */
  async getTransaction(hash: string): Promise<TransactionRecord> {
    return withRetry(async () => {
      const record = await this.server.transactions().transaction(hash).call();
      return parseHorizonTransaction(record);
    }, { maxAttempts: this.maxRetries });
  }

  /**
   * Perform a lightweight connectivity/freshness check.
   *
   * @returns Request latency in ms, the latest ledger's closed timestamp, and its sequence number.
   */
  async healthCheck(): Promise<{ latencyMs: number; latestLedgerClosedAt: number; sequence: number }> {
    const start = Date.now();
    const ledger = await this.getLatestLedger();
    return {
      latencyMs: Date.now() - start,
      latestLedgerClosedAt: ledger.closedAt,
      sequence: ledger.sequence,
    };
  }
}
