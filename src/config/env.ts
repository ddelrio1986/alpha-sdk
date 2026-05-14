/**
 * @module config/env
 * @description Environment variable loader with type coercion and fallbacks.
 * Never throws on missing optional variables — returns defaults instead.
 */

import {
  DEFAULT_POLL_INTERVAL_MS,
  DEFAULT_MAX_LEDGER_PAGES,
  DEFAULT_MAX_RETRIES,
  DEFAULT_RETRY_BASE_DELAY_MS,
  DEFAULT_MAX_LEDGER_AGE_SECONDS,
  DEFAULT_LOG_LEVEL,
} from './defaults.js';
import type { NetworkId } from './networks.js';

/** Log level union matching pino's accepted values. */
export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

/** Parsed environment configuration. */
export interface EnvConfig {
  readonly network: NetworkId;
  readonly horizonUrl: string | undefined;
  readonly sorobanRpcUrl: string | undefined;
  readonly pollIntervalMs: number;
  readonly maxLedgerPages: number;
  readonly maxRetries: number;
  readonly retryBaseDelayMs: number;
  readonly maxLedgerAgeSeconds: number;
  readonly logLevel: LogLevel;
}

function parseNetwork(raw: string | undefined): NetworkId {
  if (raw === 'mainnet' || raw === 'testnet' || raw === 'futurenet') return raw;
  return 'testnet';
}

function parseLogLevel(raw: string | undefined): LogLevel {
  const valid: LogLevel[] = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];
  if (raw && (valid as string[]).includes(raw)) return raw as LogLevel;
  return DEFAULT_LOG_LEVEL;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Load and coerce environment variables into a typed config object.
 * All values are optional — missing variables fall back to SDK defaults.
 */
export function loadEnvConfig(): EnvConfig {
  const env = process.env;
  return {
    network: parseNetwork(env['PULSEER_NETWORK']),
    horizonUrl: env['PULSEER_HORIZON_URL'],
    sorobanRpcUrl: env['PULSEER_SOROBAN_RPC_URL'],
    pollIntervalMs: parsePositiveInt(env['PULSEER_POLL_INTERVAL_MS'], DEFAULT_POLL_INTERVAL_MS),
    maxLedgerPages: parsePositiveInt(env['PULSEER_MAX_LEDGER_PAGES'], DEFAULT_MAX_LEDGER_PAGES),
    maxRetries: parsePositiveInt(env['PULSEER_MAX_RETRIES'], DEFAULT_MAX_RETRIES),
    retryBaseDelayMs: parsePositiveInt(
      env['PULSEER_RETRY_BASE_DELAY_MS'],
      DEFAULT_RETRY_BASE_DELAY_MS,
    ),
    maxLedgerAgeSeconds: parsePositiveInt(
      env['PULSEER_MAX_LEDGER_AGE_SECONDS'],
      DEFAULT_MAX_LEDGER_AGE_SECONDS,
    ),
    logLevel: parseLogLevel(env['PULSEER_LOG_LEVEL']),
  };
}
