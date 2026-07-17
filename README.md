# Pulseer SDK

[![npm version](https://img.shields.io/npm/v/@pulseer/sdk.svg)](https://www.npmjs.com/package/@pulseer/sdk)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-blue.svg)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**Production-grade TypeScript SDK for monitoring, indexing, and alerting on the Stellar/Soroban network.**

Pulseer SDK provides a high-level, fully-typed interface over Horizon and Soroban RPC to let you build operational tooling — dashboards, alerting pipelines, indexers, and compliance monitors — without low-level plumbing.

## ✨ Features

- **Account Monitor** — Track XLM/asset balance changes and activity thresholds
- **Contract Monitor** — Stream and filter Soroban contract events with cursor persistence
- **Transaction Lookup** — Resolve, parse and enrich Stellar transactions
- **Health Monitor** — Track RPC/Horizon freshness and detect sync lag
- **Alert Engine** — Rule-based evaluation producing notification-ready payloads
- **Sync Service** — Cursor state management with rollback protection
- **Zero private keys** — Strictly read-only; no signing, no key handling

## 📦 Installation

✅ **Prerequisites:** Node.js >= 18. The package is published as an ES module (`"type": "module"`), so your project needs `"type": "module"` in `package.json`, or a bundler/runtime with ESM support.

```bash
npm install @pulseer/sdk
```

```bash
yarn add @pulseer/sdk
```

```bash
pnpm add @pulseer/sdk
```

## 🚀 Quick Start

Initialize a client and run a health check — the fastest way to confirm your setup works:

```typescript
import { PulseerClient } from '@pulseer/sdk';

const client = new PulseerClient({
  network: 'testnet', // 'mainnet' | 'testnet' | 'futurenet'
});

const health = await client.checkHealth();
console.log('Overall health:', health.overallStatus);
console.log('Latest ledger:', health.latestLedgerSequence);
```

`PulseerClient` resolves Horizon and Soroban RPC URLs from built-in network presets, so no URLs are required to get started. 🔧 Override them explicitly if you're running against a custom node:

```typescript
const client = new PulseerClient({
  network: 'testnet',
  horizonUrl: 'https://horizon-testnet.stellar.org',
  sorobanRpcUrl: 'https://soroban-testnet.stellar.org',
});
```

You can run this exact example from the repo — ✅ verified working against live Testnet:

```bash
npx tsx examples/01-quick-start.ts
```

```
Network config: { network: 'testnet', horizonUrl: '...', sorobanRpcUrl: '...' }
Overall health: healthy
Latest ledger: 3647539
Ledger age (s): 4
  [horizon] healthy — Horizon healthy — ledger 3647539 (age: 4s) (266ms)
  [soroban-rpc] healthy — Soroban RPC healthy — latest ledger 3647539 (278ms)
```

## ⚙️ Environment Configuration

Every `PulseerClient` option can also be supplied via environment variables — useful for containers and CI.

```bash
cp .env.example .env
# edit .env with your network + endpoint overrides
```

```typescript
import { PulseerClient, loadEnvConfig } from '@pulseer/sdk';

const client = new PulseerClient(loadEnvConfig());
```

| Env Var | Default |
|---|---|
| `PULSEER_NETWORK` | `testnet` |
| `PULSEER_HORIZON_URL` | (network preset) |
| `PULSEER_SOROBAN_RPC_URL` | (network preset) |
| `PULSEER_POLL_INTERVAL_MS` | `5000` |
| `PULSEER_MAX_RETRIES` | `3` |
| `PULSEER_MAX_LEDGER_AGE_SECONDS` | `120` |
| `PULSEER_LOG_LEVEL` | `info` |

`loadEnvConfig()` never throws on missing variables — it falls back to SDK defaults. See [Configuration Reference](./docs/configuration.md) for the full list and [`.env.example`](./.env.example) for a ready-to-copy template. 🔐 No private keys or signing credentials are ever read from environment variables — this SDK is strictly read-only.

## 🧪 Basic Usage: Monitoring an Account

```typescript
import { PulseerClient } from '@pulseer/sdk';

const client = new PulseerClient({ network: 'testnet' });

const monitor = client.accountMonitor({
  monitorId: 'my-account-monitor',
  accountIds: ['GABC...XYZ'], // replace with a real Stellar account ID
  pollIntervalMs: 10_000,
});

monitor.onOperations((accountId, operations) => {
  console.log(`[${accountId}] ${operations.length} new operations`);
});

client.alertService.onAlert((alert, notification) => {
  console.warn(`ALERT [${alert.severity}] ${alert.title}`, notification.body);
});

await monitor.start();
```

Run the bundled version against a real account (swap in one funded via [Friendbot](https://friendbot.stellar.org) 🤖 on Testnet):

```bash
STELLAR_ACCOUNT=GABC...XYZ npx tsx examples/02-account-monitor.ts
```

📂 More runnable, verified examples live in [`examples/`](./examples/) — contract event monitoring, health checks, transaction lookup, account activity snapshots, custom alert rules, cursor persistence, and notification handoff.

## 🧰 Running Tests Locally

```bash
npm install            # install dependencies
npm test               # run the unit test suite once
npm run test:watch     # watch mode
npm run test:coverage  # with coverage report
```

Unit tests never call live Horizon/RPC endpoints — they use fixtures from `src/mocks/fixtures.ts`. See the [Testing Guide](./docs/testing.md) for test structure and coverage targets.

## 📖 Documentation

Full documentation is available in the [`docs/`](./docs/) directory:

| Document | Description |
|---|---|
| [Architecture](./docs/architecture.md) | System design and component overview |
| [Configuration Reference](./docs/configuration.md) | Full client options and environment variables |
| [Security Model](./docs/security.md) | Read-only boundary and threat model |
| [Monitoring Workflows](./docs/monitoring-workflows.md) | Account and contract monitoring guides |
| [Sync & Cursors](./docs/sync-cursors.md) | Cursor persistence and rollback protection |
| [Alerting](./docs/alerting.md) | Rule evaluation and notification payloads |
| [Testing Guide](./docs/testing.md) | Test structure, fixtures, coverage targets |
| [API Reference](./docs/api/) | Generated TypeDoc reference (`npm run docs`) |

## 🩺 Troubleshooting

| ⚠️ Symptom | 🔍 Likely Cause | 💡 Fix |
|---|---|---|
| `PulseerSdkError: PulseerClient configuration is invalid` | `horizonUrl`/`sorobanRpcUrl` isn't a valid absolute URL, or an unsupported `network` value was passed | Inspect the thrown error's `meta.context.issues` for the exact field; `network` must be `'mainnet' \| 'testnet' \| 'futurenet'` |
| `NotFoundError: Not Found` from an account/contract monitor | The account or contract ID doesn't exist on the target network — e.g. still using a placeholder ID like `GABC...XYZ` | Swap in a real ID for the network you're targeting; fund a Testnet account with [Friendbot](https://friendbot.stellar.org) |
| `Cannot use import statement outside a module` | Consuming project is using CommonJS `require()` | Pulseer SDK ships ESM-only; add `"type": "module"` to your `package.json`, or use a dynamic `import()` |
| Requests are slow or retry repeatedly before failing | Public Testnet/Mainnet endpoints are rate-limited or briefly unavailable | The SDK retries transient failures automatically (tune via `maxRetries` / `retryBaseDelayMs`); for heavy polling workloads, point at a dedicated Horizon/RPC node |
| `npx tsx examples/...` fails immediately with a resolution error | Dependencies not installed yet | Run `npm install` from the repo root first |
| A monitor never reports any activity | Wrong `accountIds`/`contractId` for the target network, or the account/contract is simply idle | Confirm recent activity in [Stellar Expert](https://stellar.expert/) for that network; set `PULSEER_LOG_LEVEL=debug` for verbose polling logs |
| `npm run docs` or `npm run typecheck` fails | Usually a local working-tree issue, not the SDK itself | Run `git status` to check for uncommitted changes, then `npm run typecheck` to see the exact error |

## 🔒 Security

This SDK is **strictly read-only**. It never handles, stores, or transmits private keys, mnemonics, or signing credentials of any kind. See [SECURITY.md](./SECURITY.md) for the full security model.

## 🤝 Contributing

This project uses **GrantFox** 🏆 for grant management. All contributions are tracked and eligible for rewards through the GrantFox platform.

```bash
npm install       # 1. install dependencies
npm run build     # 2. build
npm test          # 3. run tests
npm run lint      # 4. lint
npm run format    # 5. format
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for full development setup, commit conventions, branch naming, and PR guidelines.

## 📄 License

[MIT](./LICENSE) © Pulseer Maintainers
