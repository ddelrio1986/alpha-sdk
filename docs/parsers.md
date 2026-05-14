# Parsers Reference

Parsers live in `src/parsers/` and transform raw API responses into typed SDK models.

## parseLedger

```ts
import { parseLedger } from '@pulseer/sdk';
const header = parseLedger(rawHorizonLedgerRecord);
```

Converts a raw Horizon ledger JSON object into a `LedgerHeader`. Throws `PulseerSdkError(PARSE_ERROR)` if `sequence` or `hash` is missing.

## parseHorizonTransaction

```ts
import { parseHorizonTransaction } from '@pulseer/sdk';
const tx = parseHorizonTransaction(rawHorizonTransactionRecord);
```

Converts a raw Horizon transaction record into a `TransactionRecord`. Both `successful` and `feeCharged` are normalised; memo fields default to `null`.

## parseHorizonOperation

```ts
import { parseHorizonOperation } from '@pulseer/sdk';
const op = parseHorizonOperation(rawHorizonOperationRecord);
```

Converts a raw Horizon operation into a `HorizonOperationEvent`. The ledger sequence is derived from the Horizon paging token using bit-shift arithmetic (paging_token >> 32).

## parseSorobanEvent

```ts
import { parseSorobanEvent } from '@pulseer/sdk';
const event = parseSorobanEvent(rawRpcEventRecord);
```

Converts a raw Soroban RPC event into a `SorobanEvent`. Topics are serialised to strings; the value is JSON-serialised. The `eventIndex` is extracted from the composite `id` field.

## parseContractEvent / filterContractEvents

```ts
import { parseContractEvent, filterContractEvents } from '@pulseer/sdk';

// Single event with filter metadata:
const event = parseContractEvent(rawEvent, ['transfer']);
event.passedFilters; // boolean
event.matchedTopics; // string[]

// Batch filter by contractId + topics:
const matched = filterContractEvents(rawEvents, contractId, topicFilters);
```

`filterContractEvents` is the primary tool used by `ContractMonitor` internally.
