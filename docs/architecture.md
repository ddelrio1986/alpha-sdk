# Architecture

## Overview

Pulseer SDK is structured as a layered dependency graph. Each layer only depends on layers below it — no upward dependencies exist.

```
┌─────────────────────────────────────────────────────┐
│                   Consumer Application              │
└────────────────────────┬────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────┐
│             PulseerClient  (Orchestrator)            │
│  accountMonitor() │ contractMonitor() │ healthMonitor│
└──────┬────────────┴──────────┬────────┴─────┬────────┘
       │                       │              │
┌──────▼──────┐    ┌───────────▼───┐  ┌──────▼──────┐
│  Monitors   │    │   Services    │  │ AlertService │
│ Account     │    │ AccountActivity│  │ SyncService  │
│ Contract    │    │ ContractEvent  │  │              │
│ Event       │    │ LedgerHealth   │  │              │
│ Health      │    │ TxLookup       │  │              │
└──────┬──────┘    └───────────────┘  └─────────────┘
       │
┌──────▼──────────────────────────────────────────────┐
│                    Providers                         │
│         HorizonProvider │ SorobanRpcProvider         │
└──────┬──────────────────┴──────────────────────┬─────┘
       │                                          │
┌──────▼──────────┐                  ┌────────────▼─────┐
│ Horizon REST API│                  │ Soroban JSON-RPC  │
└─────────────────┘                  └──────────────────┘
```

## Layers

### 1. Config (`src/config/`)
Static constants, network presets, env loader. No side effects.

### 2. Models (`src/models/`)
Pure TypeScript interface files. Zero runtime code — types only. Tree-shaken out of production bundles.

### 3. Validation (`src/validation/`)
Zod schemas that mirror every model. Used at the boundary of untrusted external data.

### 4. Errors (`src/errors/`)
`PulseerSdkError` base class and the canonical `ErrorCode` registry.

### 5. Utils (`src/utils/`)
Stateless, pure utility functions: `amount`, `address`, `hash`, `time`, `result`, `retry`, `redact`, `logger`.

### 6. Parsers (`src/parsers/`)
Transform raw API responses into typed domain models. Throw `PulseerSdkError(PARSE_ERROR)` on invalid input.

### 7. Providers (`src/client/HorizonProvider`, `SorobanRpcProvider`)
Thin, typed wrappers over `@stellar/stellar-sdk` with retry logic. Read-only.

### 8. Monitors (`src/client/*Monitor`)
Polling loops that consume providers, advance cursors via SyncService, and feed data to AlertService.

### 9. Services (`src/services/`)
Higher-level orchestration: `AccountActivityService`, `ContractEventService`, `LedgerHealthService`, `TransactionLookupService`, `RuleEvaluationService`, `NotificationHandoffService`.

### 10. Public API (`src/index.ts`)
Single barrel file re-exporting everything the consumer needs.

## Key Design Decisions

| Decision | Rationale |
|---|---|
| Result<T, E> monad | Avoid silent failures; force callers to handle errors |
| BigInt for XLM amounts | Eliminate float precision risk for financial data |
| Cursor rollback guard | Prevent accidental data loss in production monitors |
| Redact utility on all config logging | Ensure credentials never leak to log pipelines |
| No private key surface | Security hard boundary — SDK is read-only by design |
