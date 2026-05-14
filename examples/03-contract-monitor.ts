/**
 * @example 03-contract-monitor
 * Streams events from a Soroban contract with topic filtering.
 * Run: npx tsx examples/03-contract-monitor.ts
 */
import { PulseerClient } from '../src/index.js';

const CONTRACT_ID = process.env['SOROBAN_CONTRACT_ID'] ?? 'CDEF...XYZ';

async function main(): Promise<void> {
  const client = new PulseerClient({ network: 'testnet' });

  const monitor = client.contractMonitor({
    monitorId: 'example-contract-monitor',
    contractId: CONTRACT_ID,
    topicFilters: ['transfer'],
    persistCursor: false,
    pollIntervalMs: 8_000,
  });

  monitor.onEvents(async (events) => {
    console.log(`Received ${events.length} matched events:`);
    for (const event of events) {
      console.log(
        `  [${event.id}] topics=${event.topics.join(',')} ledger=${event.ledgerSequence}`,
      );
    }
  });

  console.log(`Monitoring contract ${CONTRACT_ID} — press Ctrl+C to stop.`);
  await monitor.start();

  process.on('SIGINT', () => {
    monitor.stop();
    process.exit(0);
  });
}

main().catch(console.error);
