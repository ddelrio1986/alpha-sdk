# Security Policy

## Scope

Pulseer SDK is a **read-only** monitoring and indexing library. It does **not** and will **never**:

- Accept, store, or transmit private keys or mnemonics
- Sign transactions or authorize fund movements
- Generate or expose key pairs of any kind
- Interact with Stellar in any write capacity

Any reported issue involving private key handling is considered a **critical security defect**.

## Supported Versions

| Version | Supported |
|---------|-----------|
| 1.x     | ✅         |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Report vulnerabilities privately via:

- **Email**: security@pulseer.io
- **Subject**: `[SECURITY] pulseer-sdk — <brief description>`

Include:
1. A description of the vulnerability
2. Steps to reproduce
3. Potential impact assessment
4. Any suggested mitigations

We aim to acknowledge all reports within **48 hours** and provide a remediation timeline within **7 business days**.

## Threat Model

| Threat | Mitigation |
|--------|-----------|
| Key exfiltration | No key input surfaces exist in the API |
| Log injection | `redact` utility strips config secrets before logging |
| DoS via malformed RPC data | All external data validated with Zod schemas |
| Cursor rollback manipulation | `SyncService` requires explicit opt-in for unsafe rollbacks |
| Dependency confusion | Packages scoped to `@pulseer/*`; lock files committed |

## Dependency Security

Dependencies are audited on every CI run via `npm audit`. Critical and high severity findings block releases.
