/**
 * @example 07-custom-alert-rule
 * Demonstrates registering a custom alert rule with the SDK.
 * Run: npx tsx examples/07-custom-alert-rule.ts
 */
import { PulseerClient, RuleEvaluationService } from '../src/index.js';
import type { RuleDefinition, AccountActivityRecord } from '../src/index.js';
import { fixtureAccountActivity } from '../src/mocks/fixtures.js';
import pino from 'pino';

// Custom rule: flag any account with zero operations (possibly stalled watcher)
const stalledWatcherRule: RuleDefinition<AccountActivityRecord> = {
  code: 'STALLED_ACCOUNT_WATCHER',
  name: 'Stalled Account Watcher',
  defaultSeverity: 'info',
  evaluate: (activity) => {
    if (activity.operationCount === 0) {
      return {
        matched: true,
        ruleCode: 'STALLED_ACCOUNT_WATCHER',
        severity: 'info',
        title: 'No operations observed',
        description: `Account ${activity.accountId} had 0 operations in the monitored window.`,
        context: { accountId: activity.accountId },
      };
    }
    return { matched: false };
  },
};

async function main(): Promise<void> {
  const logger = pino({ level: 'warn' });
  const engine = new RuleEvaluationService<AccountActivityRecord>(logger);
  engine.register(stalledWatcherRule);

  const activity = fixtureAccountActivity({ operationCount: 0 });
  const report = engine.evaluate(activity);

  console.log(`Rules evaluated: ${report.evaluated}`);
  console.log(`Rules matched:   ${report.matchCount}`);

  for (const match of report.matched) {
    if (match.matched) {
      console.log(`\nRule: ${match.ruleCode} [${match.severity}]`);
      console.log(`Title: ${match.title}`);
      console.log(`Description: ${match.description}`);
    }
  }
}

main().catch(console.error);
