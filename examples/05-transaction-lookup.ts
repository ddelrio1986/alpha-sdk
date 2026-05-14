/**
 * @example 05-transaction-lookup
 * Resolves a transaction by hash and prints its details.
 * Run: STELLAR_TX_HASH=<hash> npx tsx examples/05-transaction-lookup.ts
 */
import { PulseerClient, TransactionLookupService } from '../src/index.js';

const TX_HASH = process.env['STELLAR_TX_HASH'] ?? 'a'.repeat(64);

async function main(): Promise<void> {
  const client = new PulseerClient({ network: 'testnet' });
  const service = new TransactionLookupService(client.horizon, client['log'] as never);

  const result = await service.lookup(TX_HASH);

  if (!result.ok) {
    console.error('Lookup failed:', result.error.message);
    process.exit(1);
  }

  const { transaction } = result.value;
  console.log('Transaction:', transaction.hash);
  console.log('Ledger:     ', transaction.ledgerSequence);
  console.log('Successful: ', transaction.successful);
  console.log('Fee charged:', transaction.feeCharged, 'stroops');
  console.log('Operations: ', transaction.operationCount);
  console.log('Result code:', transaction.resultCode);
}

main().catch(console.error);
