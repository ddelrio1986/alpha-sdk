/**
 * @group unit
 * Tests for the SyncService cursor management and rollback guard.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { SyncService } from '../../src/client/SyncService.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';
import { fixtureCursor } from '../../src/mocks/fixtures.js';
import pino from 'pino';

const logger = pino({ level: 'silent' });

describe('SyncService', () => {
  let sync: SyncService;

  beforeEach(() => {
    sync = new SyncService({ logger });
  });

  it('returns null state for an unknown monitor', () => {
    expect(sync.getState('unknown-monitor')).toBeNull();
  });

  it('advances a cursor and stores it', async () => {
    const cursor = fixtureCursor({ ledgerSequence: 1000 });
    await sync.advance({ monitorId: 'test', newCursor: cursor });

    const state = sync.getState('test');
    expect(state).not.toBeNull();
    expect(state?.cursor?.ledgerSequence).toBe(1000);
  });

  it('allows advancing the cursor forward', async () => {
    await sync.advance({ monitorId: 'test', newCursor: fixtureCursor({ ledgerSequence: 500 }) });
    await sync.advance({ monitorId: 'test', newCursor: fixtureCursor({ ledgerSequence: 600 }) });

    const state = sync.getState('test');
    expect(state?.cursor?.ledgerSequence).toBe(600);
  });

  it('throws UNSAFE_CURSOR_ROLLBACK on backward advance without opt-in', async () => {
    await sync.advance({ monitorId: 'test', newCursor: fixtureCursor({ ledgerSequence: 1000 }) });

    await expect(
      sync.advance({ monitorId: 'test', newCursor: fixtureCursor({ ledgerSequence: 900 }) })
    ).rejects.toThrow(PulseerSdkError);

    await expect(
      sync.advance({ monitorId: 'test', newCursor: fixtureCursor({ ledgerSequence: 900 }) })
    ).rejects.toMatchObject({ code: ErrorCode.UNSAFE_CURSOR_ROLLBACK });
  });

  it('allows rollback with explicit allowRollback: true', async () => {
    await sync.advance({ monitorId: 'test', newCursor: fixtureCursor({ ledgerSequence: 1000 }) });

    const result = await sync.advance({
      monitorId: 'test',
      newCursor: fixtureCursor({ ledgerSequence: 900 }),
      allowRollback: true,
    });

    expect(result.rolledBack).toBe(true);
    expect(result.newCursor.ledgerSequence).toBe(900);
  });

  it('increments advanceCount on each advance', async () => {
    await sync.advance({ monitorId: 'test', newCursor: fixtureCursor({ ledgerSequence: 100 }) });
    await sync.advance({ monitorId: 'test', newCursor: fixtureCursor({ ledgerSequence: 200 }) });

    const state = sync.getCursorState('test');
    expect(state?.advanceCount).toBe(2);
  });

  it('reset() removes cursor state', async () => {
    await sync.advance({ monitorId: 'test', newCursor: fixtureCursor() });
    sync.reset('test');
    expect(sync.getState('test')).toBeNull();
  });

  it('snapshot() and restore() round-trip correctly', async () => {
    await sync.advance({ monitorId: 'monitor-a', newCursor: fixtureCursor({ ledgerSequence: 100 }) });
    const snap = sync.snapshot();

    const sync2 = new SyncService({ logger });
    sync2.restore(snap);
    expect(sync2.getCursorState('monitor-a')?.cursor.ledgerSequence).toBe(100);
  });

  it('listMonitorIds() returns all tracked monitors', async () => {
    await sync.advance({ monitorId: 'a', newCursor: fixtureCursor() });
    await sync.advance({ monitorId: 'b', newCursor: fixtureCursor() });
    expect(sync.listMonitorIds()).toEqual(expect.arrayContaining(['a', 'b']));
  });
});
