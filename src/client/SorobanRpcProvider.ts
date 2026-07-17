/**
 * @module client/SorobanRpcProvider
 * @description Typed wrapper around the Soroban JSON-RPC API.
 * Strictly read-only — no transaction submission or signing.
 */

import { rpc as SorobanRpc } from '@stellar/stellar-sdk';
import type { SorobanEvent } from '../models/event.js';
import type { SorobanNetworkInfo } from '../models/network.js';
import { parseSorobanEvent } from '../parsers/sorobanEvent.js';
import { withRetry } from '../utils/retry.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type pino from 'pino';

/** Configuration options for {@link SorobanRpcProvider}. */
export interface SorobanRpcProviderOptions {
  /** Base URL of the Soroban JSON-RPC endpoint to query. */
  readonly sorobanRpcUrl: string;
  /** Maximum number of retry attempts for failed requests. Defaults to 3. */
  readonly maxRetries?: number | undefined;
  /** Logger instance used for structured logging within the provider. */
  readonly logger: pino.Logger;
}

/** Parameters for `getEvents` queries. */
export interface GetEventsParams {
  /** Starting ledger for the event window. */
  readonly startLedger: number;
  /** Contract ID to filter events for. */
  readonly contractId?: string | undefined;
  /** Topic filter segments. */
  readonly topicFilters?: readonly string[] | undefined;
  /** Maximum number of events to return (max 200). */
  readonly limit?: number | undefined;
  /** Pagination cursor for subsequent pages. */
  readonly cursor?: string | undefined;
}

/**
 * Provides typed, retry-backed access to Soroban RPC read endpoints.
 */
export class SorobanRpcProvider {
  private readonly server: SorobanRpc.Server;
  private readonly log: pino.Logger;
  private readonly maxRetries: number;

  constructor(options: SorobanRpcProviderOptions) {
    this.server = new SorobanRpc.Server(options.sorobanRpcUrl, { allowHttp: false });
    this.log = options.logger.child({ component: 'SorobanRpcProvider' });
    this.maxRetries = options.maxRetries ?? 3;
  }

  /**
   * Fetch the network info from the Soroban RPC node.
   * Equivalent to `getNetwork` + `getLatestLedger` combined.
   *
   * @returns The current network's latest ledger, close time, and protocol version.
   */
  async getNetworkInfo(): Promise<SorobanNetworkInfo> {
    return withRetry(async () => {
      const [ledger, network] = await Promise.all([
        this.server.getLatestLedger(),
        this.server.getNetwork(),
      ]);
      return {
        latestLedger: ledger.sequence,
        latestLedgerCloseTime: '', // not directly available from getLatestLedger
        oldestLedger: 0, // not directly available from getLatestLedger
        oldestLedgerCloseTime: '',
        protocolVersion: Number(network.protocolVersion ?? 0),
      };
    }, { maxAttempts: this.maxRetries });
  }

  /**
   * Fetch Soroban contract events with optional filtering.
   * Returns parsed `SorobanEvent` objects.
   *
   * @param params - Event query parameters (start ledger, contract/topic filters, paging).
   * @returns The matched events and a cursor for fetching the next page, if any.
   */
  async getEvents(params: GetEventsParams): Promise<{ events: SorobanEvent[]; cursor: string | null }> {
    return withRetry(async () => {
      const filters: SorobanRpc.Api.EventFilter[] = [];

      if (params.contractId) {
        filters.push({
          type: 'contract',
          contractIds: [params.contractId],
          ...(params.topicFilters ? { topics: [params.topicFilters as string[]] } : {}),
        });
      }

      const result = await this.server.getEvents({
        startLedger: params.startLedger,
        filters,
        limit: params.limit ?? 200,
        ...(params.cursor !== undefined ? { cursor: params.cursor } : {}),
      });

      const events = (result.events ?? []).map(parseSorobanEvent);
      const latestCursor = result.events?.length
        ? result.events[result.events.length - 1]?.id ?? null
        : null;

      this.log.debug(
        { count: events.length, startLedger: params.startLedger },
        'Fetched Soroban events',
      );

      return { events, cursor: latestCursor };
    }, { maxAttempts: this.maxRetries });
  }

  /**
   * Return the latest ledger sequence from the RPC node.
   *
   * @returns The latest ledger's sequence number.
   */
  async getLatestLedger(): Promise<{ sequence: number }> {
    return withRetry(async () => {
      const result = await this.server.getLatestLedger();
      return {
        sequence: result.sequence,
      };
    }, { maxAttempts: this.maxRetries });
  }

  /**
   * Perform a lightweight health check against the RPC node.
   *
   * @returns Request latency in ms, the latest ledger sequence, and the protocol version.
   */
  async healthCheck(): Promise<{ latencyMs: number; latestLedger: number; protocolVersion: number }> {
    const start = Date.now();
    const info = await this.getNetworkInfo();
    return {
      latencyMs: Date.now() - start,
      latestLedger: info.latestLedger,
      protocolVersion: info.protocolVersion,
    };
  }
}
