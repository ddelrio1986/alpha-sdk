/**
 * @module services/ContractEventService
 * @description High-level service for querying and streaming Soroban contract events.
 */

import type { SorobanRpcProvider } from '../client/SorobanRpcProvider.js';
import type { SorobanEvent } from '../models/event.js';
import type { Result } from '../utils/result.js';
import { ok, err } from '../utils/result.js';
import { filterContractEvents } from '../parsers/contractEvent.js';
import { isValidContractId } from '../utils/address.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type pino from 'pino';

/** Query parameters for fetching Soroban contract events. */
export interface ContractEventQueryOptions {
  /** Contract to query events for. */
  readonly contractId: string;
  /** Ledger sequence to start querying from. */
  readonly startLedger: number;
  /** Optional topic filters to narrow the event set. */
  readonly topicFilters?: readonly string[] | undefined;
  /** Maximum events to fetch per call. */
  readonly limit?: number | undefined;
  /** Soroban RPC paging cursor to start from. */
  readonly cursor?: string | undefined;
}

/** Paginated set of contract events returned by {@link ContractEventService.queryEvents}. */
export interface ContractEventQueryResult {
  /** Events matching the query, after filtering. */
  readonly events: SorobanEvent[];
  /** Cursor to pass to the next call for further pagination, or null if exhausted. */
  readonly nextCursor: string | null;
  /** Number of events returned after filtering. */
  readonly totalFetched: number;
}

/**
 * Provides paginated contract event querying with built-in filter support.
 */
export class ContractEventService {
  private readonly soroban: SorobanRpcProvider;
  private readonly log: pino.Logger;

  /**
   * Constructs a new ContractEventService instance.
   *
   * @param soroban - Soroban JSON-RPC provider used to fetch contract events.
   * @param logger - Logger instance; a child logger scoped to this service is derived from it.
   */
  constructor(soroban: SorobanRpcProvider, logger: pino.Logger) {
    this.soroban = soroban;
    this.log = logger.child({ service: 'ContractEventService' });
  }

  /**
   * Query contract events for a given ledger window.
   * Returns a paginated Result — never throws to the caller.
   *
   * @param options - Query parameters (contract ID, start ledger, filters, limit, cursor).
   * @returns A `Result` containing the filtered events, next page cursor, and fetched
   * count, or an error if validation or the underlying RPC call failed.
   */
  async queryEvents(options: ContractEventQueryOptions): Promise<Result<ContractEventQueryResult>> {
    if (!isValidContractId(options.contractId)) {
      return err(
        new PulseerSdkError(ErrorCode.INVALID_CONTRACT_ID, `Invalid contract ID: "${options.contractId}"`),
      );
    }

    try {
      const { events: rawEvents, cursor: nextCursor } = await this.soroban.getEvents({
        startLedger: options.startLedger,
        contractId: options.contractId,
        topicFilters: options.topicFilters,
        limit: options.limit ?? 200,
        cursor: options.cursor,
      });

      const filtered = filterContractEvents(rawEvents, options.contractId, options.topicFilters ?? []);

      this.log.debug(
        { contractId: options.contractId, count: filtered.length },
        'Contract events queried',
      );

      return ok({
        events: filtered,
        nextCursor,
        totalFetched: filtered.length,
      });
    } catch (e) {
      this.log.error({ err: e, contractId: options.contractId }, 'ContractEventService.queryEvents failed');
      return err(
        e instanceof PulseerSdkError
          ? e
          : new PulseerSdkError(ErrorCode.SOROBAN_RPC_FAILED, `Failed to query events for ${options.contractId}`, {}, e),
      );
    }
  }
}
