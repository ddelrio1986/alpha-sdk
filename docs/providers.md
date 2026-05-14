# Providers

## HorizonProvider

Wraps the Horizon REST API for read-only Stellar data access.

### Methods

| Method | Returns | Description |
|---|---|---|
| `getLatestLedger()` | `LedgerHeader` | Fetch the most recently closed ledger |
| `getLedger(sequence)` | `LedgerHeader` | Fetch a specific ledger by sequence |
| `getAccount(accountId)` | `AccountSnapshot` | Fetch current account state and balances |
| `getAccountTransactions(accountId, cursor?, limit?)` | `TransactionRecord[]` | Paginated transaction history |
| `getAccountOperations(accountId, cursor?, limit?)` | `HorizonOperationEvent[]` | Paginated operation history |
| `getTransaction(hash)` | `TransactionRecord` | Resolve a transaction by hash |
| `healthCheck()` | `{ latencyMs, latestLedgerClosedAt, sequence }` | Lightweight freshness check |

All methods wrap calls in `withRetry()` with configurable `maxRetries`.

## SorobanRpcProvider

Wraps the Soroban JSON-RPC API for contract event access and network info.

### Methods

| Method | Returns | Description |
|---|---|---|
| `getNetworkInfo()` | `SorobanNetworkInfo` | Protocol version and latest ledger |
| `getLatestLedger()` | `{ sequence, closeTime }` | Latest closed ledger from RPC |
| `getEvents(params)` | `{ events, cursor }` | Fetch Soroban events with filters |
| `healthCheck()` | `{ latencyMs, latestLedger, protocolVersion }` | RPC health probe |

### getEvents Parameters

```ts
{
  startLedger: number;        // required: starting ledger
  contractId?: string;        // optional: filter to one contract
  topicFilters?: string[];    // optional: topic substring filters
  limit?: number;             // max 200
  cursor?: string;            // pagination cursor from previous call
}
```

## Retry Behaviour

Both providers use `withRetry()` (exponential backoff + jitter). Default: 3 attempts, 500ms base delay, 250ms jitter. Override via `PulseerClient` config:

```ts
new PulseerClient({ maxRetries: 5, retryBaseDelayMs: 1000 });
```
