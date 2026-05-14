/**
 * @module errors/errorCodes
 * @description Canonical error code registry for the Pulseer SDK.
 * Every thrown error carries one of these codes for programmatic handling.
 */

export const ErrorCode = {
  // ── Configuration ─────────────────────────────────────────────────────────
  /** Client was constructed with an invalid or incomplete configuration. */
  INVALID_CONFIG: 'PULSEER_INVALID_CONFIG',
  /** A required environment variable is missing. */
  MISSING_ENV_VAR: 'PULSEER_MISSING_ENV_VAR',

  // ── Network / Provider ────────────────────────────────────────────────────
  /** Horizon request failed after all retry attempts. */
  HORIZON_REQUEST_FAILED: 'PULSEER_HORIZON_REQUEST_FAILED',
  /** Soroban RPC request failed after all retry attempts. */
  SOROBAN_RPC_FAILED: 'PULSEER_SOROBAN_RPC_FAILED',
  /** Network request timed out. */
  REQUEST_TIMEOUT: 'PULSEER_REQUEST_TIMEOUT',
  /** Response body could not be parsed. */
  PARSE_ERROR: 'PULSEER_PARSE_ERROR',

  // ── Validation ────────────────────────────────────────────────────────────
  /** Incoming data failed Zod schema validation. */
  VALIDATION_FAILED: 'PULSEER_VALIDATION_FAILED',
  /** A Stellar account ID is malformed. */
  INVALID_ACCOUNT_ID: 'PULSEER_INVALID_ACCOUNT_ID',
  /** A Soroban contract ID is malformed. */
  INVALID_CONTRACT_ID: 'PULSEER_INVALID_CONTRACT_ID',
  /** A transaction hash is malformed. */
  INVALID_TX_HASH: 'PULSEER_INVALID_TX_HASH',

  // ── Cursor / Sync ─────────────────────────────────────────────────────────
  /** Attempted an unsafe cursor rollback without the explicit allow flag. */
  UNSAFE_CURSOR_ROLLBACK: 'PULSEER_UNSAFE_CURSOR_ROLLBACK',
  /** Cursor state file is corrupt or unreadable. */
  CURSOR_STATE_CORRUPT: 'PULSEER_CURSOR_STATE_CORRUPT',
  /** Cursor sequence number is out of valid range. */
  CURSOR_OUT_OF_RANGE: 'PULSEER_CURSOR_OUT_OF_RANGE',

  // ── Monitor ───────────────────────────────────────────────────────────────
  /** Monitor has already been started. */
  MONITOR_ALREADY_RUNNING: 'PULSEER_MONITOR_ALREADY_RUNNING',
  /** Monitor was stopped before it could complete the current cycle. */
  MONITOR_STOPPED: 'PULSEER_MONITOR_STOPPED',

  // ── Health ────────────────────────────────────────────────────────────────
  /** Ledger data is stale beyond the configured threshold. */
  LEDGER_STALE: 'PULSEER_LEDGER_STALE',
  /** RPC node reported unhealthy status. */
  NODE_UNHEALTHY: 'PULSEER_NODE_UNHEALTHY',

  // ── Internal ──────────────────────────────────────────────────────────────
  /** Unexpected internal SDK error. */
  INTERNAL_ERROR: 'PULSEER_INTERNAL_ERROR',
} as const;

/** Union of all valid error codes. */
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
