/**
 * @example 09-notification-handoff
 * Shows how to transform alerts into notification payloads for delivery.
 * Run: npx tsx examples/09-notification-handoff.ts
 */
import { AlertService, NotificationHandoffService } from '../src/index.js';
import { fixtureAccountActivity } from '../src/mocks/fixtures.js';
import pino from 'pino';

async function main(): Promise<void> {
  const logger = pino({ level: 'silent' });

  const alertService = new AlertService({ logger });
  const handoff = new NotificationHandoffService(logger, {
    network: 'testnet',
    defaultChannels: ['webhook', 'slack'],
  });

  // Collect payloads for delivery
  const pendingDelivery: ReturnType<typeof handoff.toPayload>[] = [];

  alertService.onAlert((_alert, notification) => {
    pendingDelivery.push(notification);
  });

  // Trigger alerts
  await alertService.evaluateAccountActivity(
    fixtureAccountActivity({ operationCount: 100, failedTransactionCount: 5, transactionCount: 10 }),
  );

  console.log(`\n${pendingDelivery.length} notification payload(s) ready for delivery:\n`);
  for (const payload of pendingDelivery) {
    console.log('──────────────────────────────────────────');
    console.log('Alert ID:   ', payload.alertId);
    console.log('Rule:       ', payload.ruleCode);
    console.log('Severity:   ', payload.severity);
    console.log('Title:      ', payload.title);
    console.log('Channels:   ', payload.channels.join(', '));
    console.log('Explorer:   ', payload.explorerUrl ?? 'N/A');
    console.log('Data:', JSON.stringify(payload.data, null, 2));
  }

  // Simulate delivery (consumer responsibility)
  console.log('\n→ In production, forward these payloads to your webhook/Slack/PagerDuty adapter.');
}

main().catch(console.error);
