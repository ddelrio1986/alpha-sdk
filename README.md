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

```bash
npm install @pulseer/sdk
```

## 🚀 Quick Start

```typescript
import { PulseerClient } from '@pulseer/sdk';

const client = new PulseerClient({
  network: 'testnet',
  horizonUrl: 'https://horizon-testnet.stellar.org',
  sorobanRpcUrl: 'https://soroban-testnet.stellar.org',
});

// Monitor an account for large outflows
const monitor = client.accountMonitor();
const result = await monitor.fetchActivity('GABC...XYZ');
if (result.ok) {
  console.log(result.value.operations);
}

// Stream contract events
const contractMonitor = client.contractMonitor();
await contractMonitor.startPolling({
  contractId: 'C...',
  onEvent: (event) => console.log(event),
});
```

## 📖 Documentation

Full documentation is available in the [`docs/`](./docs/) directory:

| Document | Description |
|---|---|
| [Architecture](./docs/architecture.md) | System design and component overview |
| [Security Model](./docs/security.md) | Read-only boundary and threat model |
| [Monitoring Workflows](./docs/monitoring-workflows.md) | Account and contract monitoring guides |
| [Sync & Cursors](./docs/sync-cursors.md) | Cursor persistence and rollback protection |
| [Alerting](./docs/alerting.md) | Rule evaluation and notification payloads |
| [API Reference](./docs/api/) | Generated TypeDoc reference |

## 🔒 Security

This SDK is **strictly read-only**. It never handles, stores, or transmits private keys, mnemonics, or signing credentials of any kind. See [SECURITY.md](./SECURITY.md) for the full security model.

## 🤝 Contributing

This project uses **GrantFox** for grant management. All contributions are tracked and eligible for rewards through the GrantFox platform.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup, commit conventions, and PR guidelines.

## 📄 License

[MIT](./LICENSE) © Pulseer Maintainers
