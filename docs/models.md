# Models Reference

All models are pure TypeScript interfaces. They carry zero runtime cost — types are tree-shaken from the compiled bundle when not used as values.

## Account Models

| Type | Purpose |
|---|---|
| `AccountId` | Branded string for Stellar G... keys |
| `AccountBalance` | Single balance entry (asset code, issuer, amount) |
| `AccountSnapshot` | Point-in-time account state |
| `AccountActivityRecord` | Aggregated op/tx counts over a ledger window |

## Alert Models

| Type | Purpose |
|---|---|
| `Alert` | Immutable fired alert with lifecycle status |
| `AlertId` | UUID string for stable alert identity |
| `AlertStatus` | `open \| acknowledged \| resolved` |
| `AlertSummary` | Lightweight list-view variant |

## Cursor Models

| Type | Purpose |
|---|---|
| `Cursor` | Position bookmark in a ledger/event stream |
| `CursorKind` | `ledger \| paging_token \| event_sequence` |
| `CursorState` | Persistent cursor with advance counter |
| `CursorCheckpoint` | Recovery checkpoint |

## Event Models

| Type | Purpose |
|---|---|
| `SorobanEvent` | Normalised Soroban contract event |
| `SorobanEventType` | `contract \| system \| diagnostic` |
| `HorizonOperationEvent` | Normalised Horizon operation |

## Health Models

| Type | Purpose |
|---|---|
| `HealthStatus` | `healthy \| degraded \| unhealthy \| unknown` |
| `HealthCheckResult` | Per-component check output |
| `HealthReport` | Aggregated report across all components |

## Rule Models

| Type | Purpose |
|---|---|
| `RuleSeverity` | `info \| low \| medium \| high \| critical` |
| `RuleResult` | Discriminated union of match/no-match |
| `RuleDefinition<TInput>` | Typed rule with evaluate function |

## Amount Convention

All XLM amounts are **decimal strings** (e.g. `"100.5000000"`), never floats. Use the `amount` utils for conversion:

```ts
import { xlmToStroops, stroopsToXlm } from '@pulseer/sdk';
const stroops = xlmToStroops('100.0000000'); // 1_000_000_000n
const xlm = stroopsToXlm(1_000_000_000n);   // "100.0000000"
```
