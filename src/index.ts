/**
 * @module index
 * @description Pulseer SDK — unified public API surface.
 *
 * Import from `@pulseer/sdk` for the full SDK.
 * Import from `@pulseer/sdk/client` for client classes only.
 * Import from `@pulseer/sdk/models` for types only (zero runtime cost).
 *
 * SECURITY: This SDK is strictly read-only. No private keys, transaction
 * signing, or fund movement is exposed by any public API in this package.
 */

// ── Primary Entry Point ───────────────────────────────────────────────────────
export { PulseerClient } from './client/PulseerClient.js';

// ── Client Layer ──────────────────────────────────────────────────────────────
export { HorizonProvider } from './client/HorizonProvider.js';
export { SorobanRpcProvider } from './client/SorobanRpcProvider.js';
export { AccountMonitor } from './client/AccountMonitor.js';
export { ContractMonitor } from './client/ContractMonitor.js';
export { EventMonitor } from './client/EventMonitor.js';
export { HealthMonitor } from './client/HealthMonitor.js';
export { SyncService } from './client/SyncService.js';
export { AlertService } from './client/AlertService.js';

// ── Services ──────────────────────────────────────────────────────────────────
export { AccountActivityService } from './services/AccountActivityService.js';
export { ContractEventService } from './services/ContractEventService.js';
export { LedgerHealthService } from './services/LedgerHealthService.js';
export { TransactionLookupService } from './services/TransactionLookupService.js';
export { RuleEvaluationService } from './services/RuleEvaluationService.js';
export { NotificationHandoffService } from './services/NotificationHandoffService.js';

// ── Models (Types) ────────────────────────────────────────────────────────────
export type {
  AccountId,
  AccountBalance,
  AccountSnapshot,
  AccountActivityRecord,
} from './models/account.js';

export type { Alert, AlertId, AlertStatus, AlertSummary } from './models/alert.js';
export type { Asset, AssetType, AssetAmount, AssetBalance } from './models/asset.js';
export type { ContractId, ContractDescriptor, ContractMonitorStatus } from './models/contract.js';
export type { Cursor, CursorKind, CursorState, CursorCheckpoint } from './models/cursor.js';
export type { SorobanEvent, SorobanEventType, HorizonOperationEvent, EventSource } from './models/event.js';
export type { HealthStatus, HealthCheckResult, HealthReport } from './models/health.js';
export type { LedgerHeader, LedgerRange } from './models/ledger.js';
export type {
  MonitorStatus,
  BaseMonitorConfig,
  AccountMonitorConfig,
  ContractMonitorConfig,
  HealthMonitorConfig,
} from './models/monitor.js';
export type { NetworkStatus, SorobanNetworkInfo } from './models/network.js';
export type { NotificationPayload, NotificationChannel } from './models/notification.js';
export type { RuleDefinition, RuleResult, RuleSeverity } from './models/rule.js';
export type { SyncState, SyncAdvanceRequest, SyncAdvanceResult, SyncStatus } from './models/sync.js';
export type { TransactionRecord, TransactionLookupResult } from './models/transaction.js';

// ── Errors ────────────────────────────────────────────────────────────────────
export { PulseerSdkError } from './errors/PulseerSdkError.js';
export { ErrorCode } from './errors/errorCodes.js';
export type { PulseerSdkErrorMeta } from './errors/PulseerSdkError.js';

// ── Config ────────────────────────────────────────────────────────────────────
export { NETWORK_PRESETS } from './config/networks.js';
export type { NetworkId, NetworkPreset } from './config/networks.js';
export { loadEnvConfig } from './config/env.js';
export type { EnvConfig, LogLevel } from './config/env.js';

// ── Validation ────────────────────────────────────────────────────────────────
export { ClientConfigSchema } from './validation/client.js';
export type { ClientConfigInput, ClientConfig } from './validation/client.js';
export { AccountIdSchema } from './validation/account.js';
export { ContractIdSchema } from './validation/contract.js';

// ── Utils ─────────────────────────────────────────────────────────────────────
export { ok, err, tryAsync, mapOk, unwrapOrThrow } from './utils/result.js';
export type { Result, Ok, Err } from './utils/result.js';
export { withRetry } from './utils/retry.js';
export { xlmToStroops, stroopsToXlm, compareXlm, exceedsThreshold, addXlm } from './utils/amount.js';
export { isValidAccountId, isValidContractId, isValidTxHash, truncateAddress } from './utils/address.js';
export { isValidHash, normaliseHash, shortHash } from './utils/hash.js';
export { createLogger, setInternalLogger } from './utils/logger.js';
export { redactObject, redactUrl, redactConfig } from './utils/redact.js';
export { unixToIso, isoToUnix, nowIso, nowUnix, ledgerAgeSeconds, formatDuration } from './utils/time.js';

// ── Parsers ───────────────────────────────────────────────────────────────────
export { parseLedger } from './parsers/ledger.js';
export { parseHorizonTransaction } from './parsers/horizonTransaction.js';
export { parseHorizonOperation } from './parsers/horizonOperation.js';
export { parseSorobanEvent } from './parsers/sorobanEvent.js';
export { parseContractEvent, filterContractEvents } from './parsers/contractEvent.js';
export type { ContractEvent } from './parsers/contractEvent.js';

// ── Mocks (for consumer testing) ─────────────────────────────────────────────
export { MockPulseerClient, MockAccountMonitor, MockContractMonitor, MockHealthMonitor } from './mocks/MockPulseerClient.js';
export * from './mocks/fixtures.js';
