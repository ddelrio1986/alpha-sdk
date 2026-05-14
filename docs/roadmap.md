# Roadmap

This document tracks planned features, integrations, and improvements for future releases.

## v1.x — Stability & Hardening

- [ ] File-backed cursor persistence adapter
- [ ] Redis cursor persistence adapter
- [ ] Alert deduplication engine (window-based)
- [ ] Webhook delivery with built-in retry
- [ ] TypeDoc API reference hosted on GitHub Pages
- [ ] GitHub Actions CI workflow

## v1.5 — Observability

- [ ] **Prometheus metrics exporter**
  - `pulseer_poll_cycles_total{monitor_id}` counter
  - `pulseer_events_processed_total{contract_id}` counter
  - `pulseer_alerts_total{rule_code, severity}` counter
  - `pulseer_ledger_age_seconds` gauge
  - `pulseer_horizon_request_duration_seconds` histogram

- [ ] **OpenTelemetry tracing**
  - Span per poll cycle
  - Attribute propagation for ledger sequence and monitor ID

## v2.0 — Extended Coverage

- [ ] **SARIF export** for GitHub Advanced Security integration
  - Map `RuleSeverity` to SARIF `level` values
  - Produce `sarif.json` report from `AlertService.getAlerts()`

- [ ] **Multi-network support** — monitor mainnet + testnet simultaneously

- [ ] **Blocklist rules** — flag transactions from/to known suspicious addresses

- [ ] **Soroban ledger entry monitoring** — watch for specific contract storage changes

## v2.5 — Enterprise

- [ ] Multi-tenant cursor namespace isolation
- [ ] Audit log export (immutable append-only event stream)
- [ ] Compliance report generation (Stellar treasury workflows)

## Non-Goals (Permanent)

These will never be part of Pulseer SDK:

- ❌ Private key handling or transaction signing
- ❌ Fund movement of any kind
- ❌ Key derivation or wallet management
- ❌ On-chain write operations
