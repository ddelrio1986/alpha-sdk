/**
 * @example 06-account-activity-service
 * Fetches a complete account activity snapshot using the high-level service.
 * Run: STELLAR_ACCOUNT=<G...> npx tsx examples/06-account-activity.ts
 */
import { PulseerClient, AccountActivityService } from '../src/index.js';
import pino from 'pino';

const ACCOUNT = process.env['STELLAR_ACCOUNT'] ?? '';

async function main(): Promise<void> {
  if (!ACCOUNT) {
    console.error('Set STELLAR_ACCOUNT environment variable');
    process.exit(1);
  }

  const logger = pino({ level: 'warn', transport: { target: 'pino-pretty' } });
  const client = new PulseerClient({ network: 'testnet' });
  const service = new AccountActivityService(client.horizon, logger);

  const result = await service.fetchActivity({ accountId: ACCOUNT });

  if (!result.ok) {
    console.error('Error:', result.error.message);
    process.exit(1);
  }

  const { snapshot, activityRecord } = result.value;
  console.log('\n── Account Snapshot ──────────────────────');
  console.log('Account ID:    ', snapshot.accountId);
  console.log('Ledger:        ', snapshot.ledgerSequence);
  console.log('Subentries:    ', snapshot.subentryCount);
  console.log('Balances:');
  for (const b of snapshot.balances) {
    console.log(`  ${b.assetCode}: ${b.balance}`);
  }

  console.log('\n── Activity Record ───────────────────────');
  console.log('Operations:    ', activityRecord.operationCount);
  console.log('Transactions:  ', activityRecord.transactionCount);
  console.log('Failed Txs:    ', activityRecord.failedTransactionCount);
}

main().catch(console.error);
