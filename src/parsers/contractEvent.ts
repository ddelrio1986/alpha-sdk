/**
 * @module parsers/contractEvent
 * @description Higher-level contract event parser that applies topic-based filtering
 * and normalises events to a consistent envelope format.
 */

import type { SorobanEvent } from '../models/event.js';
import { parseSorobanEvent } from './sorobanEvent.js';

/** A filtered, enriched contract event ready for downstream rule evaluation. */
export interface ContractEvent extends SorobanEvent {
  /** The filter tags that matched this event, if topic filters were applied. */
  readonly matchedTopics: readonly string[];
  /** Whether this event passed all configured topic filters. */
  readonly passedFilters: boolean;
}

/**
 * Parse and filter raw Soroban events for a specific contract.
 *
 * @param raw - Raw Soroban RPC event data.
 * @param topicFilters - Optional array of topic prefix strings to filter on.
 * @returns A `ContractEvent` with filter metadata attached.
 */
export function parseContractEvent(
  raw: unknown,
  topicFilters: readonly string[] = [],
): ContractEvent {
  const base = parseSorobanEvent(raw);

  let passedFilters = true;
  const matchedTopics: string[] = [];

  if (topicFilters.length > 0) {
    // An event passes if ALL filters match at least one topic
    passedFilters = topicFilters.every((filter) => {
      const matched = base.topics.some((topic) => topic.includes(filter));
      if (matched) matchedTopics.push(filter);
      return matched;
    });
  }

  return {
    ...base,
    matchedTopics,
    passedFilters,
  };
}

/**
 * Filter an array of raw Soroban events, returning only those that match the
 * given contract ID and optional topic filters.
 *
 * @param rawEvents - Raw Soroban RPC event records.
 * @param contractId - Contract ID that parsed events must match.
 * @param topicFilters - Optional array of topic prefix strings to filter on.
 * @returns The parsed `ContractEvent`s that match `contractId` and pass all topic filters.
 */
export function filterContractEvents(
  rawEvents: readonly unknown[],
  contractId: string,
  topicFilters: readonly string[] = [],
): ContractEvent[] {
  return rawEvents
    .map((raw) => parseContractEvent(raw, topicFilters))
    .filter((e) => e.contractId === contractId && e.passedFilters);
}
