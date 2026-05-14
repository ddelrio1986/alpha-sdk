/**
 * @module parsers/sorobanEvent
 * @description Parse raw Soroban RPC event records into typed SorobanEvent objects.
 */

import type { SorobanEvent, SorobanEventType } from '../models/event.js';
import { isoToUnix } from '../utils/time.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';

/** Raw event shape returned by the Soroban RPC `getEvents` method. */
interface RawSorobanEvent {
  id: string;
  type: string;
  ledger: number;
  ledgerClosedAt: string;
  contractId?: string;
  txHash?: string;
  topic: string[];
  value: {
    xdr?: string;
    [key: string]: unknown;
  };
  inSuccessfulContractCall?: boolean;
}

const VALID_TYPES: SorobanEventType[] = ['contract', 'system', 'diagnostic'];

function toEventType(raw: string): SorobanEventType {
  if ((VALID_TYPES as string[]).includes(raw)) return raw as SorobanEventType;
  return 'contract';
}

/**
 * Parse a raw Soroban RPC event into a typed `SorobanEvent`.
 * The event ID format is: `{ledger}-{txIndex}-{eventIndex}`.
 */
export function parseSorobanEvent(raw: unknown): SorobanEvent {
  const r = raw as RawSorobanEvent;

  if (typeof r?.id !== 'string' || typeof r?.ledger !== 'number') {
    throw new PulseerSdkError(
      ErrorCode.PARSE_ERROR,
      'Soroban event is missing required fields (id, ledger)',
      { context: { raw } },
    );
  }

  // Event index is the last segment of the composite ID
  const parts = r.id.split('-');
  const eventIndex = parts.length >= 3 ? parseInt(parts[parts.length - 1] ?? '0', 10) : 0;

  // Serialise topics to strings for storage/comparison
  const topics = (r.topic ?? []).map((t) => (typeof t === 'string' ? t : JSON.stringify(t)));

  // Serialise value payload
  const value =
    typeof r.value === 'object' && r.value !== null
      ? JSON.stringify(r.value)
      : String(r.value ?? '');

  return {
    id: r.id,
    contractId: r.contractId ?? '',
    ledgerSequence: r.ledger,
    ledgerClosedAt: isoToUnix(r.ledgerClosedAt),
    txHash: (r.txHash ?? '').toLowerCase(),
    type: toEventType(r.type),
    topics,
    value,
    eventIndex,
  };
}
