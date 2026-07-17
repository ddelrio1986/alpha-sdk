/**
 * @group unit
 * Tests for HorizonProvider: successful calls, failed/retried requests,
 * serialization of raw Horizon records into typed models, and error handling.
 *
 * HorizonProvider constructs its own `Horizon.Server` internally with no DI hook,
 * so these tests build the provider normally (construction performs no I/O) and
 * then swap the private `server` field for a fake with the same call-builder
 * shape Horizon.Server exposes (`ledgers().order().limit().call()`, etc).
 */
import { describe, it, expect, vi } from 'vitest';
import pino from 'pino';
import { HorizonProvider } from '../../src/client/HorizonProvider.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';

const logger = pino({ level: 'silent' });

const RAW_LEDGER = {
  sequence: 1000,
  hash: 'b'.repeat(64),
  prev_hash: 'c'.repeat(64),
  closed_at: '2025-06-01T12:00:00.000Z',
  transaction_count: 10,
  operation_count: 20,
  failed_transaction_count: 1,
  base_fee_in_stroops: 100,
  base_reserve_in_stroops: 5_000_000,
};

const RAW_TX = {
  hash: 'a'.repeat(64),
  ledger: 1000,
  created_at: '2025-06-01T12:00:00.000Z',
  source_account: 'GABC123',
  source_account_sequence: '1000',
  successful: true,
  fee_charged: '100',
  max_fee: '100',
  operation_count: 1,
  paging_token: '4398046511104',
  result_code: 'tx_success',
};

const OP_PAGING_TOKEN = ((1000n << 32n) + 100n).toString();
const RAW_OPERATION = {
  paging_token: OP_PAGING_TOKEN,
  transaction_hash: 'd'.repeat(64),
  created_at: '2025-06-01T12:00:00.000Z',
  type: 'payment',
  source_account: 'GABC123',
  transaction_successful: true,
  amount: '10.0000000',
};

const RAW_ACCOUNT = {
  id: 'GABC1234567890EXAMPLESTELLARACCOUNT00000000000000000000000',
  sequence: '1000000001',
  subentry_count: 2,
  balances: [
    { asset_type: 'native', balance: '100.0000000' },
    { asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: 'GISSUER', balance: '50.0000000' },
  ],
};

/** Builds a chainable fake matching Horizon's `.foo().bar().call()` builder pattern. */
function chainBuilder(result: unknown, opts: { reject?: boolean } = {}) {
  const builder: Record<string, ReturnType<typeof vi.fn>> = {};
  const chainMethods = ['order', 'limit', 'ledger', 'accountId', 'forAccount', 'includeFailed', 'cursor', 'transaction'];
  for (const m of chainMethods) {
    builder[m] = vi.fn(() => builder);
  }
  builder['call'] = opts.reject
    ? vi.fn(() => Promise.reject(result))
    : vi.fn(() => Promise.resolve(result));
  return builder;
}

function makeProvider(maxRetries = 3) {
  const provider = new HorizonProvider({ horizonUrl: 'https://horizon-testnet.stellar.org', logger, maxRetries });
  return provider;
}

function setServer(provider: HorizonProvider, server: Record<string, unknown>) {
  (provider as unknown as { server: unknown }).server = server;
}

describe('HorizonProvider', () => {
  describe('getLatestLedger', () => {
    it('parses a successful response into a LedgerHeader', async () => {
      const provider = makeProvider();
      const ledgers = chainBuilder({ records: [RAW_LEDGER] });
      setServer(provider, { ledgers: vi.fn(() => ledgers) });

      const ledger = await provider.getLatestLedger();

      expect(ledger.sequence).toBe(1000);
      expect(ledger.transactionCount).toBe(10);
      expect(ledgers['order']).toHaveBeenCalledWith('desc');
      expect(ledgers['limit']).toHaveBeenCalledWith(1);
    });

    it('throws HORIZON_REQUEST_FAILED when no ledger records are returned', async () => {
      const provider = makeProvider(1);
      const ledgers = chainBuilder({ records: [] });
      setServer(provider, { ledgers: vi.fn(() => ledgers) });

      await expect(provider.getLatestLedger()).rejects.toMatchObject({
        code: ErrorCode.HORIZON_REQUEST_FAILED,
      });
    });

    it('retries once on a transient failure and then succeeds', async () => {
      const provider = makeProvider(2);
      const ledgers = chainBuilder({ records: [RAW_LEDGER] });
      const call = vi.fn()
        .mockRejectedValueOnce(new Error('network blip'))
        .mockResolvedValueOnce({ records: [RAW_LEDGER] });
      ledgers['call'] = call;
      setServer(provider, { ledgers: vi.fn(() => ledgers) });

      const ledger = await provider.getLatestLedger();
      expect(ledger.sequence).toBe(1000);
      expect(call).toHaveBeenCalledTimes(2);
    });

    it('throws the underlying error once retries are exhausted', async () => {
      const provider = makeProvider(1);
      const err = new Error('Horizon unreachable');
      const ledgers = chainBuilder(err, { reject: true });
      setServer(provider, { ledgers: vi.fn(() => ledgers) });

      await expect(provider.getLatestLedger()).rejects.toThrow('Horizon unreachable');
    });
  });

  describe('getLedger', () => {
    it('fetches a ledger by sequence', async () => {
      const provider = makeProvider();
      const ledgers = chainBuilder(RAW_LEDGER);
      setServer(provider, { ledgers: vi.fn(() => ledgers) });

      const ledger = await provider.getLedger(1000);
      expect(ledger.sequence).toBe(1000);
      expect(ledgers['ledger']).toHaveBeenCalledWith(1000);
    });
  });

  describe('getAccount', () => {
    it('merges account balances with the latest ledger snapshot', async () => {
      const provider = makeProvider();
      const accounts = chainBuilder(RAW_ACCOUNT);
      const ledgers = chainBuilder({ records: [RAW_LEDGER] });
      setServer(provider, {
        accounts: vi.fn(() => accounts),
        ledgers: vi.fn(() => ledgers),
      });

      const snapshot = await provider.getAccount(RAW_ACCOUNT.id);

      expect(snapshot.accountId).toBe(RAW_ACCOUNT.id);
      expect(snapshot.ledgerSequence).toBe(1000);
      expect(snapshot.subentryCount).toBe(2);
      expect(snapshot.balances).toHaveLength(2);
      expect(snapshot.balances[0]).toMatchObject({ assetCode: 'XLM', isNative: true });
      expect(snapshot.balances[1]).toMatchObject({ assetCode: 'USDC', assetIssuer: 'GISSUER', isNative: false });
      expect(accounts['accountId']).toHaveBeenCalledWith(RAW_ACCOUNT.id);
    });

    it('propagates a not-found style error without retrying past maxRetries', async () => {
      const provider = makeProvider(1);
      const notFound = Object.assign(new Error('Not Found'), { name: 'NotFoundError' });
      const accounts = chainBuilder(notFound, { reject: true });
      setServer(provider, { accounts: vi.fn(() => accounts) });

      await expect(provider.getAccount('GMISSING')).rejects.toThrow('Not Found');
    });
  });

  describe('getAccountTransactions', () => {
    it('fetches and parses transactions with default paging', async () => {
      const provider = makeProvider();
      const transactions = chainBuilder({ records: [RAW_TX] });
      setServer(provider, { transactions: vi.fn(() => transactions) });

      const txs = await provider.getAccountTransactions('GABC123');

      expect(txs).toHaveLength(1);
      expect(txs[0]?.hash).toBe(RAW_TX.hash);
      expect(transactions['limit']).toHaveBeenCalledWith(200);
      expect(transactions['cursor']).not.toHaveBeenCalled();
    });

    it('applies a cursor and custom limit when provided', async () => {
      const provider = makeProvider();
      const transactions = chainBuilder({ records: [] });
      setServer(provider, { transactions: vi.fn(() => transactions) });

      await provider.getAccountTransactions('GABC123', 'some-cursor', 50);

      expect(transactions['limit']).toHaveBeenCalledWith(50);
      expect(transactions['cursor']).toHaveBeenCalledWith('some-cursor');
    });

    it('returns an empty array when the account has no transactions', async () => {
      const provider = makeProvider();
      const transactions = chainBuilder({ records: [] });
      setServer(provider, { transactions: vi.fn(() => transactions) });

      const txs = await provider.getAccountTransactions('GABC123');
      expect(txs).toEqual([]);
    });
  });

  describe('getAccountOperations', () => {
    it('fetches and parses operations, deriving ledger sequence from paging token', async () => {
      const provider = makeProvider();
      const operations = chainBuilder({ records: [RAW_OPERATION] });
      setServer(provider, { operations: vi.fn(() => operations) });

      const ops = await provider.getAccountOperations('GABC123');

      expect(ops).toHaveLength(1);
      expect(ops[0]?.ledgerSequence).toBe(1000);
      expect(ops[0]?.operationType).toBe('payment');
      expect(ops[0]?.transactionSuccessful).toBe(true);
    });

    it('applies a cursor when provided', async () => {
      const provider = makeProvider();
      const operations = chainBuilder({ records: [] });
      setServer(provider, { operations: vi.fn(() => operations) });

      await provider.getAccountOperations('GABC123', 'op-cursor', 25);

      expect(operations['cursor']).toHaveBeenCalledWith('op-cursor');
      expect(operations['limit']).toHaveBeenCalledWith(25);
    });
  });

  describe('getTransaction', () => {
    it('fetches and parses a single transaction by hash', async () => {
      const provider = makeProvider();
      const transactions = chainBuilder(RAW_TX);
      setServer(provider, { transactions: vi.fn(() => transactions) });

      const tx = await provider.getTransaction(RAW_TX.hash);
      expect(tx.hash).toBe(RAW_TX.hash);
      expect(transactions['transaction']).toHaveBeenCalledWith(RAW_TX.hash);
    });

    it('propagates errors for an unknown hash', async () => {
      const provider = makeProvider(1);
      const notFound = new Error('Not Found');
      const transactions = chainBuilder(notFound, { reject: true });
      setServer(provider, { transactions: vi.fn(() => transactions) });

      await expect(provider.getTransaction('deadbeef')).rejects.toThrow('Not Found');
    });
  });

  describe('healthCheck', () => {
    it('reports latency and latest ledger info on success', async () => {
      const provider = makeProvider();
      const ledgers = chainBuilder({ records: [RAW_LEDGER] });
      setServer(provider, { ledgers: vi.fn(() => ledgers) });

      const health = await provider.healthCheck();

      expect(health.sequence).toBe(1000);
      expect(health.latestLedgerClosedAt).toBeTypeOf('number');
      expect(health.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it('propagates the error when Horizon is unreachable', async () => {
      const provider = makeProvider(1);
      const ledgers = chainBuilder(new Error('ECONNREFUSED'), { reject: true });
      setServer(provider, { ledgers: vi.fn(() => ledgers) });

      await expect(provider.healthCheck()).rejects.toThrow('ECONNREFUSED');
    });
  });
});
