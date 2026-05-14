# Sync & Cursors

## What Is a Cursor?

A cursor is a bookmark that records where a monitor has processed up to in the ledger history. The SDK uses three cursor kinds:

| Kind | Value | Use Case |
|---|---|---|
| `ledger` | Ledger sequence number | Generic ledger-range bookmarking |
| `paging_token` | Horizon paging token string | Account operation pagination |
| `event_sequence` | Soroban event ID | Contract event streaming |

## The Rollback Guard

**Hard Requirement**: The `SyncService` refuses cursor rollbacks by default.

```ts
// This THROWS PulseerSdkError(UNSAFE_CURSOR_ROLLBACK):
await sync.advance({ monitorId: 'monitor-a', newCursor: { ledgerSequence: 900, ... } });
// If the current cursor is at ledger 1000.

// This is ALLOWED:
await sync.advance({
  monitorId: 'monitor-a',
  newCursor: { ledgerSequence: 900, ... },
  allowRollback: true, // explicit opt-in
});
```

### Why?
Rolling a cursor back means events between the rollback point and the previous cursor position will be **re-processed**. In alert systems this can cause alert storms. In indexers it can produce duplicate entries. The guard requires operators to consciously choose this behaviour.

## Cursor Persistence

The default `SyncService` stores cursors **in memory only**. For production deployments you should persist the cursor snapshot:

```ts
// 1. Capture snapshot periodically
const snap = sync.snapshot();
await fs.writeFile('.pulseer-cursors.json', JSON.stringify(snap));

// 2. On restart, restore it
const snap = JSON.parse(await fs.readFile('.pulseer-cursors.json', 'utf8'));
sync.restore(snap);
```

A file-backed adapter, Redis adapter, or database adapter can be built around these two primitives.

## Cursor Checkpoints

For critical monitors, take checkpoints before processing large event batches. If processing fails midway, restore from the checkpoint rather than the advanced cursor.

## Lag Monitoring

`SyncState.lagLedgers` reports the gap between the cursor's position and the chain tip. The `HealthMonitor` surfaces this as part of its degradation detection. Alert on `lagLedgers > threshold` to detect stalled monitors early.
