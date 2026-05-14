# Configuration Reference

## PulseerClient Options

```ts
new PulseerClient({
  network: 'testnet',              // 'mainnet' | 'testnet' | 'futurenet' (default: 'testnet')
  horizonUrl: 'https://...',       // Override preset Horizon URL
  sorobanRpcUrl: 'https://...',    // Override preset Soroban RPC URL
  pollIntervalMs: 5000,            // Global polling interval (ms)
  maxLedgerPages: 200,             // Max ledger pages per poll
  maxRetries: 3,                   // Retry attempts for transient failures
  retryBaseDelayMs: 500,           // Base delay for exponential backoff
  maxLedgerAgeSeconds: 120,        // Staleness threshold for health checks
  logLevel: 'info',                // 'trace'|'debug'|'info'|'warn'|'error'|'fatal'
});
```

## Environment Variable Overrides

All config options can be set via environment variables. SDK defaults apply for any missing variables.

| Env Var | Type | Default |
|---|---|---|
| `PULSEER_NETWORK` | `mainnet\|testnet\|futurenet` | `testnet` |
| `PULSEER_HORIZON_URL` | URL string | (network preset) |
| `PULSEER_SOROBAN_RPC_URL` | URL string | (network preset) |
| `PULSEER_POLL_INTERVAL_MS` | number | `5000` |
| `PULSEER_MAX_LEDGER_PAGES` | number | `200` |
| `PULSEER_MAX_RETRIES` | number | `3` |
| `PULSEER_RETRY_BASE_DELAY_MS` | number | `500` |
| `PULSEER_MAX_LEDGER_AGE_SECONDS` | number | `120` |
| `PULSEER_LOG_LEVEL` | string | `info` |

```ts
import { loadEnvConfig } from '@pulseer/sdk';
const envConfig = loadEnvConfig();
const client = new PulseerClient(envConfig);
```

## Network Presets

| Network | Horizon URL | Soroban RPC URL |
|---|---|---|
| `mainnet` | `https://horizon.stellar.org` | (configurable) |
| `testnet` | `https://horizon-testnet.stellar.org` | `https://soroban-testnet.stellar.org` |
| `futurenet` | `https://horizon-futurenet.stellar.org` | `https://rpc-futurenet.stellar.org` |
