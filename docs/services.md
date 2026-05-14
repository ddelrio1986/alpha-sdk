# Services Reference

## AccountActivityService

Provides parallel account data fetching in a single call.

```ts
const service = new AccountActivityService(client.horizon, logger);
const result = await service.fetchActivity({ accountId: 'G...' });
if (result.ok) {
  const { snapshot, operations, transactions, activityRecord } = result.value;
}
```

Returns `Result<AccountActivityResult>` — never throws.

---

## ContractEventService

Paginated Soroban event querying with topic filters.

```ts
const service = new ContractEventService(client.soroban, logger);
const result = await service.queryEvents({
  contractId: 'C...',
  startLedger: 12345678,
  topicFilters: ['swap'],
  limit: 100,
});
```

---

## LedgerHealthService

On-demand freshness assessment combining both Horizon and Soroban RPC checks.

```ts
const service = new LedgerHealthService(client.horizon, client.soroban, logger);
const result = await service.assessHealth();
const isFresh = await service.isFresh();
```

---

## TransactionLookupService

Hash-based transaction resolution with batch support.

```ts
const service = new TransactionLookupService(client.horizon, logger);
const result = await service.lookup('abc123...');
const many = await service.lookupMany(['hash1', 'hash2', 'hash3']);
```

---

## RuleEvaluationService

Generic, stateless rule engine for custom evaluation pipelines.

```ts
const engine = new RuleEvaluationService<AccountActivityRecord>(logger);
engine.register(myRule1, myRule2);
const report = engine.evaluate(activityRecord);
// report.matched = array of matched rule results
```

---

## NotificationHandoffService

Transforms `Alert` objects into `NotificationPayload` for delivery.

```ts
const handoff = new NotificationHandoffService(logger, { network: 'testnet' });
const payload = handoff.toPayload(alert);
// Forward payload to webhook, Slack, PagerDuty, etc.
```
