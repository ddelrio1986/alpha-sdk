# Alerting

## Overview

The alert pipeline has three stages:

```
Input Data  →  Rule Evaluation  →  Alert  →  Notification Payload  →  Delivery (consumer)
```

The SDK handles the first three stages. **Delivery is always the consumer's responsibility.**

## Built-in Rules

| Rule Code | Trigger | Default Severity |
|---|---|---|
| `HIGH_OP_COUNT` | `operationCount > 50` per poll window | `high` |
| `HIGH_FAILED_TX_RATIO` | Failed tx ratio ≥ 30% | `medium` |
| `CONTRACT_EVENT_BURST` | > 50 contract events in single poll | `low` |

## Custom Rules

Register additional rules via `PulseerClient` constructor:

```ts
const myRule: RuleDefinition<AccountActivityRecord> = {
  code: 'LARGE_XLM_OUTFLOW',
  name: 'Large XLM outflow',
  defaultSeverity: 'critical',
  evaluate: (activity) => {
    // your logic here
    return { matched: false };
  },
};

const client = new PulseerClient({}, {
  customAlertRules: [myRule],
});
```

Or use `RuleEvaluationService` directly for stateless evaluation.

## Alert Lifecycle

```
open  →  acknowledged  →  resolved
```

Alerts are immutable value objects. Status transitions produce new records, not mutations.

## Notification Handoff

```ts
const handoff = new NotificationHandoffService(logger, {
  network: 'testnet',
  defaultChannels: ['webhook', 'slack'],
});

client.alertService.onAlert((alert, notification) => {
  // Forward `notification` to your delivery layer
  await myWebhookClient.send(notification);
});
```

`NotificationPayload` is a serialisable, JSON-safe object. Pass it directly to:
- Webhook endpoints
- PagerDuty Events API
- Slack Incoming Webhooks
- Email templates

## Severity Scoring

| Severity | Score |
|---|---|
| `info` | 0 |
| `low` | 1 |
| `medium` | 2 |
| `high` | 3 |
| `critical` | 4 |

Use `SEVERITY_SCORES[severity]` to compare or sort alerts programmatically.

## Roadmap

- **SARIF export**: Structured alert output in SARIF format for GitHub Advanced Security integration
- **Prometheus metrics**: `pulseer_alerts_total{rule,severity}` counter
- **Alert deduplication**: Window-based deduplication to prevent alert storms
- **Webhook retry**: Built-in exponential-backoff webhook delivery (opt-in)
