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
export const FIXTURE_TIMESTAMP_UNIX = 1748779200;

export const FIXTURE_ACCOUNT_ID = 'GABC1234567890EXAMPLESTELLARACCOUNT00000000000000000000000';
export const FIXTURE_CONTRACT_ID = 'CDEF1234567890EXAMPLESOROBANCONTRACT0000000000000000000000';
export const FIXTURE_TX_HASH = 'a'.repeat(64);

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

export const fixtureAccountActivity = (overrides: Partial<AccountActivityRecord> = {}): AccountActivityRecord => ({
  accountId: FIXTURE_ACCOUNT_ID,
  fromLedger: 990,
  toLedger: 1000,
  operationCount: 5,
  transactionCount: 3,
  failedTransactionCount: 0,
  ...overrides,
});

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

export const fixtureCursor = (overrides: Partial<Cursor> = {}): Cursor => ({
  kind: 'paging_token',
  value: '4398046511104',
  updatedAt: FIXTURE_TIMESTAMP_ISO,
  ledgerSequence: 1000,
  ...overrides,
});

export const fixtureCursorState = (overrides: Partial<CursorState> = {}): CursorState => ({
  monitorId: 'test-monitor',
  cursor: fixtureCursor(),
  advanceCount: 1,
  allowUnsafeRollback: false,
  ...overrides,
});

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
