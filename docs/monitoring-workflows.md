# Monitoring Workflows

## Account Monitoring

Monitor one or more accounts for operation activity:

```ts
const monitor = client.accountMonitor({
  monitorId: 'treasury-watch',
  accountIds: ['GABC...'],
  pollIntervalMs: 5_000,
});

monitor.onOperations(async (accountId, operations) => {
  for (const op of operations) {
    console.log(op.operationType, op.ledgerSequence);
  }
});

await monitor.start();
```

### Supported Operation Types
All Horizon operation types are captured: `payment`, `create_account`, `change_trust`, `manage_sell_offer`, `path_payment_strict_send`, `invoke_host_function`, and all others.

## Contract Event Monitoring

Stream Soroban contract events with optional topic filters:

```ts
const monitor = client.contractMonitor({
  monitorId: 'amm-events',
  contractId: 'CDEF...',
  topicFilters: ['swap', 'liquidity'],
  startLedger: 12345678,
});

monitor.onEvents(async (events) => {
  events.forEach((e) => console.log(e.topics, e.value));
});

await monitor.start();
```

### Topic Filtering
Filters are **AND logic**: all specified topics must match at least one topic in the event's topic list.

## Health Monitoring

```ts
const monitor = client.healthMonitor({
  monitorId: 'infra-health',
  checkIntervalMs: 30_000,
});

monitor.onReport((report) => {
  if (report.overallStatus !== 'healthy') {
    triggerPagerDuty(report);
  }
});

await monitor.start();
```

### Health Status Semantics

| Status | Meaning |
|---|---|
| `healthy` | All checks pass within thresholds |
| `degraded` | At least one check is slow/stale but not fully down |
| `unhealthy` | At least one component is unreachable |
| `unknown` | Check has not completed yet |

## Running Multiple Monitors

All monitors share the same `client.syncService` and `client.alertService`. You can run them concurrently:

```ts
const monitors = [
  client.accountMonitor({ monitorId: 'm1', accountIds: ['G...'] }),
  client.contractMonitor({ monitorId: 'm2', contractId: 'C...' }),
  client.healthMonitor({ monitorId: 'm3', checkIntervalMs: 60_000 }),
];

await Promise.all(monitors.map((m) => m.start()));
```

## Graceful Shutdown

```ts
process.on('SIGTERM', () => {
  monitors.forEach((m) => m.stop());
  // optionally: await persist cursor snapshot
  process.exit(0);
});
```
