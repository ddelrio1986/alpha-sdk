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

export interface ContractEventQueryOptions {
  readonly contractId: string;
  readonly startLedger: number;
  readonly topicFilters?: readonly string[] | undefined;
  readonly limit?: number | undefined;
  readonly cursor?: string | undefined;
}

export interface ContractEventQueryResult {
  readonly events: SorobanEvent[];
  readonly nextCursor: string | null;
  readonly totalFetched: number;
}

/**
 * Provides paginated contract event querying with built-in filter support.
 */
export class ContractEventService {
  private readonly soroban: SorobanRpcProvider;
  private readonly log: pino.Logger;

  constructor(soroban: SorobanRpcProvider, logger: pino.Logger) {
    this.soroban = soroban;
    this.log = logger.child({ service: 'ContractEventService' });
  }

  /**
   * Query contract events for a given ledger window.
   * Returns a paginated Result — never throws to the caller.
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
