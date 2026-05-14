/**
 * @example 04-health-monitor
 * Runs periodic health checks against Horizon and Soroban RPC.
 * Run: npx tsx examples/04-health-monitor.ts
 */
import { PulseerClient } from '../src/index.js';

async function main(): Promise<void> {
  const client = new PulseerClient({ network: 'testnet', logLevel: 'warn' });

  const monitor = client.healthMonitor({
    monitorId: 'example-health-monitor',
    checkIntervalMs: 15_000,
  });

  monitor.onReport((report) => {
    const status = report.overallStatus.toUpperCase();
    const emoji = report.overallStatus === 'healthy' ? '✅' : report.overallStatus === 'degraded' ? '⚠️' : '❌';
    console.log(`${emoji} [${status}] Ledger #${report.latestLedgerSequence ?? 'unknown'} — age ${report.ledgerAgeSeconds ?? '?'}s`);
    for (const c of report.checks) {
      console.log(`   ${c.component}: ${c.status} (${c.latencyMs}ms)`);
    }
  });

  console.log('Running health checks every 15 seconds — press Ctrl+C to stop.');
  await monitor.start();

  process.on('SIGINT', () => { monitor.stop(); process.exit(0); });
}

main().catch(console.error);
