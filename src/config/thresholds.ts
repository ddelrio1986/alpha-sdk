/**
 * @module config/thresholds
 * @description Default alerting thresholds used by the rule evaluation engine.
 * All XLM amounts are in stroops (1 XLM = 10,000,000 stroops) as BigInt.
 */

/** Default threshold for flagging large single XLM transfers (100 XLM in stroops). */
export const THRESHOLD_LARGE_TRANSFER_STROOPS = 1_000_000_000n; // 100 XLM

/** Default threshold for flagging unusually high operation counts per ledger window. */
export const THRESHOLD_HIGH_OP_COUNT = 50;

/** Default threshold: minimum failed transaction ratio (0.0–1.0) before raising alert. */
export const THRESHOLD_FAILED_TX_RATIO = 0.3;

/** Default threshold: maximum Soroban event lag in ledgers before health alert. */
export const THRESHOLD_MAX_EVENT_LAG_LEDGERS = 10;

/** Default threshold: account balance (stroops) below which low-balance rule fires. */
export const THRESHOLD_LOW_BALANCE_STROOPS = 50_000_000n; // 5 XLM

/** Default maximum number of unique senders in a short window before rate-limit rule fires. */
export const THRESHOLD_MAX_UNIQUE_SENDERS = 20;
