/**
 * @module utils/retry
 * @description Exponential-backoff retry utility for transient network failures.
 * Jitter prevents thundering-herd when many monitors recover simultaneously.
 */

import { getInternalLogger } from './logger.js';
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_RETRY_BASE_DELAY_MS,
  DEFAULT_RETRY_JITTER_MS,
} from '../config/defaults.js';

/** Retry configuration options. */
export interface RetryOptions {
  /** Maximum number of attempts (including the first). Defaults to 3. */
  readonly maxAttempts?: number;
  /** Base delay in milliseconds for backoff calculation. Defaults to 500. */
  readonly baseDelayMs?: number;
  /** Maximum jitter in milliseconds. Defaults to 250. */
  readonly jitterMs?: number;
  /** Optional predicate — return false to abort retrying early. */
  readonly shouldRetry?: (error: unknown, attempt: number) => boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function calcDelay(attempt: number, baseDelayMs: number, jitterMs: number): number {
  // Exponential backoff: baseDelay * 2^attempt + random jitter
  const exponential = baseDelayMs * Math.pow(2, attempt);
  const jitter = Math.random() * jitterMs;
  return Math.round(exponential + jitter);
}

/**
 * Execute `fn` with automatic retry on failure.
 * Throws the last error if all attempts are exhausted.
 *
 * @example
 * ```ts
 * const data = await withRetry(() => fetchLedger(seq), { maxAttempts: 5 });
 * ```
 *
 * @param fn - The async operation to attempt, retried on failure.
 * @param options - Retry configuration overrides.
 * @returns The resolved value of `fn` on success.
 * @throws Re-throws the last error encountered once all attempts are exhausted.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_RETRIES;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;
  const jitterMs = options.jitterMs ?? DEFAULT_RETRY_JITTER_MS;
  const shouldRetry = options.shouldRetry ?? (() => true);
  const logger = getInternalLogger().child({ util: 'retry' });

  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt + 1 >= maxAttempts || !shouldRetry(error, attempt)) {
        break;
      }

      const delay = calcDelay(attempt, baseDelayMs, jitterMs);
      logger.warn({ attempt: attempt + 1, delayMs: delay }, 'Retrying after transient failure');
      await sleep(delay);
    }
  }

  throw lastError;
}
