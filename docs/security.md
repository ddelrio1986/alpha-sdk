# Security Model

## Principle: Read-Only by Design

Pulseer SDK enforces a **strict read-only boundary**. This is not a configuration option — it is architectural.

- No private key parameters exist anywhere in the public API
- No transaction signing logic is present in any module
- No fund movement operations are supported
- No key derivation utilities are included

Any code path that could conceivably submit a transaction or expose a private key is explicitly absent.

## Threat Mitigations

### 1. Credential Leakage in Logs
**Risk**: URL credentials or API tokens passed in config appear in log output.

**Mitigation**: The `redact` utility (`src/utils/redact.ts`) is applied to all config objects before they are logged. It recursively masks known sensitive keys (`apiKey`, `privateKey`, `token`, `password`, etc.) and strips URL credentials (`user:pass@host`).

```ts
// Internal usage in PulseerClient:
this.log.info({ config: redactConfig(input) }, 'PulseerClient initialising');
```

### 2. Unsafe Cursor Rollback
**Risk**: A misconfigured monitor rolls its cursor backwards, causing events to be re-processed or skipped.

**Mitigation**: `SyncService.advance()` throws `PulseerSdkError(UNSAFE_CURSOR_ROLLBACK)` if the new cursor represents a lower ledger sequence than the current one. Rollbacks require `allowRollback: true` as an explicit opt-in.

### 3. External Data Injection
**Risk**: Malformed or adversarially crafted responses from Horizon/Soroban RPC corrupt the SDK's internal state.

**Mitigation**: All external data passes through Zod schemas before being consumed. Invalid data throws a `PulseerSdkError(VALIDATION_FAILED)` or `PARSE_ERROR`, never silently corrupting state.

### 4. Dependency Supply-Chain Risk
**Mitigation**:
- Dependencies are locked with `package-lock.json`
- Packages scoped to `@pulseer/*` prevent dependency confusion attacks
- `npm audit` is required to pass on every CI run

## What Is NOT Mitigated Here

The SDK does not protect against:
- Compromised Horizon or RPC nodes returning incorrect ledger data
- Man-in-the-middle attacks (consumers must enforce TLS)
- Insecure storage of cursor state files (consumers own the persistence layer)

These are documented as consumer responsibilities.
