/**
 * @example 08-cursor-persistence
 * Demonstrates SyncService cursor persistence and the rollback guard.
 * Run: npx tsx examples/08-cursor-persistence.ts
 */
import { SyncService } from '../src/index.js';
import { fixtureCursor } from '../src/mocks/fixtures.js';
import { PulseerSdkError } from '../src/index.js';
import { ErrorCode } from '../src/errors/errorCodes.js';
import pino from 'pino';

async function main(): Promise<void> {
  const logger = pino({ level: 'info', transport: { target: 'pino-pretty' } });
  const sync = new SyncService({ logger });

  console.log('\n── Advancing cursor forward (safe) ──────');
  await sync.advance({ monitorId: 'demo', newCursor: fixtureCursor({ ledgerSequence: 1000 }) });
  await sync.advance({ monitorId: 'demo', newCursor: fixtureCursor({ ledgerSequence: 1100 }) });

  const state = sync.getState('demo');
  console.log('Current ledger:', state?.cursor?.ledgerSequence);

  console.log('\n── Attempting unsafe rollback (should throw) ──');
  try {
    await sync.advance({ monitorId: 'demo', newCursor: fixtureCursor({ ledgerSequence: 900 }) });
  } catch (err) {
    if (PulseerSdkError.is(err) && err.code === ErrorCode.UNSAFE_CURSOR_ROLLBACK) {
      console.log('✅ Rollback correctly blocked:', err.message);
    }
  }

  console.log('\n── Explicit rollback with allowRollback: true ──');
  const result = await sync.advance({
    monitorId: 'demo',
    newCursor: fixtureCursor({ ledgerSequence: 950 }),
    allowRollback: true,
  });
  console.log('Rolled back:', result.rolledBack, '→ ledger', result.newCursor.ledgerSequence);

  console.log('\n── Snapshot for persistence ──');
  const snap = sync.snapshot();
  console.log('Snapshot keys:', Object.keys(snap));
}

main().catch(console.error);
