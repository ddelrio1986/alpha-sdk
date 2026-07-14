# Contributing to Pulseer SDK

Thank you for your interest in contributing! This project uses **GrantFox** for grant management. All contributions are tracked and eligible for rewards through the GrantFox platform.

This document covers setup, conventions, and the PR process.

## Development Setup

```bash
# 1. Install dependencies
npm install

# 2. Build
npm run build

# 3. Run tests
npm test

# 4. Lint and format
npm run lint
npm run format
```

## Commit Conventions

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(account-monitor): add balance threshold filtering
fix(cursor): prevent unsafe rollback without explicit flag
docs(readme): update quick-start example
test(sync-service): add cursor rollback guard tests
refactor(retry): extract backoff logic to shared util
```

Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `perf`, `ci`

## Branch Naming

```
feat/account-monitor-balance-threshold
fix/cursor-rollback-guard
docs/monitoring-workflows
```

## Pull Request Guidelines

1. **One concern per PR** — don't bundle unrelated changes
2. **Tests required** — all new logic must have corresponding tests
3. **No private keys** — any PR touching signing or key handling is immediately rejected
4. **Docs updated** — update relevant markdown in `docs/` if behavior changes
5. **Typecheck passes** — `npm run typecheck` must exit clean

## Testing Standards

- Unit tests go in `tests/unit/`
- Integration tests go in `tests/integration/`
- Use `mocks/` fixtures for external data; never call live Horizon/RPC in unit tests
- Target ≥ 80% coverage for new modules

## Code Style

- Strict TypeScript — no `any`, no `@ts-ignore`
- Use `Result<T, E>` pattern from `utils/result` for fallible operations
- Use `BigInt` or `Decimal` string for all XLM/asset amounts — never floats
- Log with the shared `logger` utility, not `console.log`

## Security Guidelines

Do not introduce:
- Private key parameters, types, or fields
- Transaction submission logic
- Key derivation utilities

Such contributions will be closed without merge.
