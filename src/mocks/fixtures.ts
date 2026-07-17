/**
 * @module mocks/fixtures
 * @description Reusable typed test fixtures for all SDK domain models.
 * Import these in unit tests to avoid duplicating boilerplate.
 */

import type { AccountSnapshot, AccountActivityRecord } from '../models/account.js';
import type { Alert } from '../models/alert.js';
import type { SorobanEvent } from '../models/event.js';
import type { LedgerHeader } from '../models/ledger.js';
import type { TransactionRecord } from '../models/transaction.js';
import type { HealthReport } from '../models/health.js';
import type { Cursor, CursorState } from '../models/cursor.js';
import type { NotificationPayload } from '../models/notification.js';

/** A fixed "now" timestamp for deterministic test output. */
export const FIXTURE_TIMESTAMP_ISO = '2025-06-01T12:00:00.000Z';
/** The fixed "now" timestamp as Unix seconds — the epoch equivalent of {@link FIXTURE_TIMESTAMP_ISO}. */
export const FIXTURE_TIMESTAMP_UNIX = 1748779200;

/** A deterministic, syntactically valid Stellar account ID for use in test fixtures. */
export const FIXTURE_ACCOUNT_ID = 'GABC1234567890EXAMPLESTELLARACCOUNT00000000000000000000000';
/** A deterministic, syntactically valid Soroban contract ID for use in test fixtures. */
export const FIXTURE_CONTRACT_ID = 'CDEF1234567890EXAMPLESOROBANCONTRACT0000000000000000000000';
/** A deterministic 64-character transaction hash for use in test fixtures. */
export const FIXTURE_TX_HASH = 'a'.repeat(64);

/**
 * Builds a deterministic ledger header fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `LedgerHeader` object.
 */
export const fixtureLedgerHeader = (overrides: Partial<LedgerHeader> = {}): LedgerHeader => ({
  sequence: 1000,
  hash: 'b'.repeat(64),
  previousHash: 'c'.repeat(64),
  closedAt: FIXTURE_TIMESTAMP_UNIX,
  closedAtIso: FIXTURE_TIMESTAMP_ISO,
  transactionCount: 10,
  operationCount: 20,
  failedTransactionCount: 1,
  baseFeeInStroops: 100,
  baseReserveInStroops: 5_000_000,
  ...overrides,
});

/**
 * Builds a deterministic account snapshot fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `AccountSnapshot` object.
 */
export const fixtureAccountSnapshot = (overrides: Partial<AccountSnapshot> = {}): AccountSnapshot => ({
  accountId: FIXTURE_ACCOUNT_ID,
  ledgerSequence: 1000,
  ledgerClosedAt: FIXTURE_TIMESTAMP_UNIX,
  balances: [
    { assetCode: 'XLM', assetIssuer: 'native', balance: '100.0000000', isNative: true },
  ],
  sequenceNumber: '1000000001',
  subentryCount: 0,
  ...overrides,
});

/**
 * Builds a deterministic account activity record fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `AccountActivityRecord` object.
 */
export const fixtureAccountActivity = (overrides: Partial<AccountActivityRecord> = {}): AccountActivityRecord => ({
  accountId: FIXTURE_ACCOUNT_ID,
  fromLedger: 990,
  toLedger: 1000,
  operationCount: 5,
  transactionCount: 3,
  failedTransactionCount: 0,
  ...overrides,
});

/**
 * Builds a deterministic Soroban contract event fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `SorobanEvent` object.
 */
export const fixtureSorobanEvent = (overrides: Partial<SorobanEvent> = {}): SorobanEvent => ({
  id: '1000-0-0',
  contractId: FIXTURE_CONTRACT_ID,
  ledgerSequence: 1000,
  ledgerClosedAt: FIXTURE_TIMESTAMP_UNIX,
  txHash: FIXTURE_TX_HASH,
  type: 'contract',
  topics: ['transfer', FIXTURE_ACCOUNT_ID],
  value: '{"amount":"1000000000"}',
  eventIndex: 0,
  ...overrides,
});

/**
 * Builds a deterministic transaction record fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `TransactionRecord` object.
 */
export const fixtureTransaction = (overrides: Partial<TransactionRecord> = {}): TransactionRecord => ({
  hash: FIXTURE_TX_HASH,
  ledgerSequence: 1000,
  ledgerClosedAt: FIXTURE_TIMESTAMP_UNIX,
  ledgerClosedAtIso: FIXTURE_TIMESTAMP_ISO,
  sourceAccount: FIXTURE_ACCOUNT_ID,
  sourceAccountSequence: '1000000001',
  successful: true,
  feeCharged: '100',
  maxFee: '100',
  operationCount: 1,
  resultCode: 'tx_success',
  pagingToken: '4398046511104',
  memoType: null,
  memo: null,
  ...overrides,
});

/**
 * Builds a deterministic cursor fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `Cursor` object.
 */
export const fixtureCursor = (overrides: Partial<Cursor> = {}): Cursor => ({
  kind: 'paging_token',
  value: '4398046511104',
  updatedAt: FIXTURE_TIMESTAMP_ISO,
  ledgerSequence: 1000,
  ...overrides,
});

/**
 * Builds a deterministic cursor state fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `CursorState` object.
 */
export const fixtureCursorState = (overrides: Partial<CursorState> = {}): CursorState => ({
  monitorId: 'test-monitor',
  cursor: fixtureCursor(),
  advanceCount: 1,
  allowUnsafeRollback: false,
  ...overrides,
});

/**
 * Builds a deterministic alert fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `Alert` object.
 */
export const fixtureAlert = (overrides: Partial<Alert> = {}): Alert => ({
  id: 'alert-uuid-0001',
  ruleCode: 'HIGH_OP_COUNT',
  title: 'High operation volume detected',
  description: 'Account exceeded op threshold.',
  severity: 'high',
  status: 'open',
  raisedAt: FIXTURE_TIMESTAMP_ISO,
  updatedAt: null,
  context: { operationCount: 51 },
  entityRef: FIXTURE_ACCOUNT_ID,
  ledgerSequence: 1000,
  ...overrides,
});

/**
 * Builds a deterministic notification payload fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `NotificationPayload` object.
 */
export const fixtureNotificationPayload = (overrides: Partial<NotificationPayload> = {}): NotificationPayload => ({
  id: 'notif-uuid-0001',
  alertId: 'alert-uuid-0001',
  ruleCode: 'HIGH_OP_COUNT',
  severity: 'high',
  title: 'High operation volume detected',
  body: 'Account exceeded op threshold.',
  alertedAt: FIXTURE_TIMESTAMP_ISO,
  channels: ['webhook', 'log'],
  data: { operationCount: 51 },
  explorerUrl: null,
  ...overrides,
});

/**
 * Builds a deterministic health report fixture for tests.
 *
 * @param overrides - Partial overrides to merge onto the base fixture.
 * @returns A complete `HealthReport` object.
 */
export const fixtureHealthReport = (overrides: Partial<HealthReport> = {}): HealthReport => ({
  overallStatus: 'healthy',
  checks: [
    {
      component: 'horizon',
      status: 'healthy',
      message: 'Horizon healthy — ledger 1000 (age: 3s)',
      latencyMs: 42,
      checkedAt: FIXTURE_TIMESTAMP_ISO,
    },
    {
      component: 'soroban-rpc',
      status: 'healthy',
      message: 'Soroban RPC healthy — latest ledger 1000',
      latencyMs: 38,
      checkedAt: FIXTURE_TIMESTAMP_ISO,
    },
  ],
  reportedAt: FIXTURE_TIMESTAMP_ISO,
  latestLedgerSequence: 1000,
  ledgerAgeSeconds: 3,
  ...overrides,
});
