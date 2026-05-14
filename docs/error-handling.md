# Error Handling

## Error Codes

All SDK errors throw a `PulseerSdkError` with a typed `code` field from the `ErrorCode` registry:

```ts
import { PulseerSdkError, ErrorCode } from '@pulseer/sdk';

try {
  await monitor.start();
} catch (err) {
  if (PulseerSdkError.is(err)) {
    switch (err.code) {
      case ErrorCode.UNSAFE_CURSOR_ROLLBACK:
        // Handle rollback attempt
        break;
      case ErrorCode.HORIZON_REQUEST_FAILED:
        // Handle Horizon outage
        break;
      default:
        throw err;
    }
  }
}
```

## Result Pattern

Services return `Result<T, E>` instead of throwing, giving callers explicit control:

```ts
const result = await txLookup.lookup(hash);

if (!result.ok) {
  logger.error({ code: result.error.code }, 'Lookup failed');
  return;
}

console.log(result.value.transaction.hash);
```

## Error Code Reference

| Code | Meaning |
|---|---|
| `PULSEER_INVALID_CONFIG` | Client constructed with invalid configuration |
| `PULSEER_HORIZON_REQUEST_FAILED` | Horizon call failed after retries |
| `PULSEER_SOROBAN_RPC_FAILED` | Soroban RPC call failed after retries |
| `PULSEER_PARSE_ERROR` | API response could not be parsed |
| `PULSEER_VALIDATION_FAILED` | Data failed Zod schema validation |
| `PULSEER_INVALID_ACCOUNT_ID` | Malformed Stellar account ID |
| `PULSEER_INVALID_CONTRACT_ID` | Malformed Soroban contract ID |
| `PULSEER_INVALID_TX_HASH` | Malformed transaction hash |
| `PULSEER_UNSAFE_CURSOR_ROLLBACK` | Rollback attempted without opt-in |
| `PULSEER_CURSOR_STATE_CORRUPT` | Cursor file unreadable |
| `PULSEER_MONITOR_ALREADY_RUNNING` | Monitor.start() called twice |
| `PULSEER_LEDGER_STALE` | Ledger age exceeds threshold |
| `PULSEER_NODE_UNHEALTHY` | Node health check failed |
| `PULSEER_INTERNAL_ERROR` | Unexpected SDK-internal error |
