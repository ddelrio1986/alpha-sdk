# Testing Guide

## Running Tests

```bash
npm test                    # run all tests once
npm run test:watch          # watch mode
npm run test:coverage       # run with coverage report
```

## Test Structure

```
tests/
└── unit/
    ├── result.test.ts            # Result<T,E> monad
    ├── amount.test.ts            # BigInt XLM/stroops conversions
    ├── address.test.ts           # Address validation
    ├── redact.test.ts            # Credential redaction
    ├── syncService.test.ts       # Cursor management + rollback guard
    ├── sorobanEventParser.test.ts # Event parsing + filtering
    ├── horizonParsers.test.ts    # Ledger + transaction parsers
    ├── pulseerSdkError.test.ts   # Error class behaviour
    ├── alertService.test.ts      # Alert rule evaluation
    ├── ruleEvaluationService.test.ts # Generic rule engine
    ├── config.test.ts            # Env loader + config schema
    └── notificationHandoff.test.ts # Payload transformation
```

## Writing Tests

All tests use **Vitest**. Test fixtures live in `src/mocks/fixtures.ts`.

```ts
import { fixtureLedgerHeader, fixtureAccountActivity } from '@pulseer/sdk';

describe('my service', () => {
  it('does something', () => {
    const ledger = fixtureLedgerHeader({ sequence: 9999 });
    expect(ledger.sequence).toBe(9999);
  });
});
```

## Coverage Targets

| Metric | Threshold |
|---|---|
| Lines | 80% |
| Functions | 80% |
| Branches | 75% |
| Statements | 80% |

Coverage reports are generated in `coverage/` (HTML) and `coverage/lcov.info` (CI).

## Integration Testing

Integration tests (calling real Horizon/Soroban endpoints) should be placed in `tests/integration/` and excluded from the standard `npm test` run. Run them explicitly with:

```bash
npx vitest run tests/integration/
```

They require a live Testnet connection and are not part of the CI unit test suite.
