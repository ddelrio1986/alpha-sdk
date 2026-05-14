/**
 * @example 01-quick-start
 * Demonstrates the minimum viable setup for a Pulseer SDK client.
 * Run: npx tsx examples/01-quick-start.ts
 */
import { PulseerClient } from '../src/index.js';

async function main(): Promise<void> {
  const client = new PulseerClient({
    network: 'testnet',
  });

  console.log('Network config:', client.networkConfig);

  const health = await client.checkHealth();
  console.log('Overall health:', health.overallStatus);
  console.log('Latest ledger:', health.latestLedgerSequence);
  console.log('Ledger age (s):', health.ledgerAgeSeconds);

  for (const check of health.checks) {
    console.log(`  [${check.component}] ${check.status} — ${check.message} (${check.latencyMs}ms)`);
  }
}

main().catch(console.error);
