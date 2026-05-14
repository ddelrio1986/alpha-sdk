/**
 * @example 02-account-monitor
 * Monitors an account for operations and logs each batch.
 * Run: npx tsx examples/02-account-monitor.ts
 */
import { PulseerClient } from '../src/index.js';

const ACCOUNT_TO_WATCH = process.env['STELLAR_ACCOUNT'] ?? 'GABC...XYZ';

async function main(): Promise<void> {
  const client = new PulseerClient({ network: 'testnet' });

  const monitor = client.accountMonitor({
    monitorId: 'example-account-monitor',
    accountIds: [ACCOUNT_TO_WATCH],
    pollIntervalMs: 10_000,
    persistCursor: false,
  });

  monitor.onOperations(async (accountId, operations) => {
    console.log(`[${accountId}] ${operations.length} new operations:`);
    for (const op of operations) {
      console.log(
        `  ledger=${op.ledgerSequence} type=${op.operationType} success=${op.transactionSuccessful}`,
      );
    }
  });

  // Register alert handler
  client.alertService.onAlert((alert, notification) => {
    console.warn(`ALERT [${alert.severity.toUpperCase()}] ${alert.title}`);
    console.warn(`  → ${notification.body}`);
  });

  console.log(`Monitoring account ${ACCOUNT_TO_WATCH} — press Ctrl+C to stop.`);
  await monitor.start();

  process.on('SIGINT', () => {
    monitor.stop();
    process.exit(0);
  });
}

main().catch(console.error);
