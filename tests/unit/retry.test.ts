/**
 * @group unit
 * Tests for the exponential-backoff retry utility.
 */
import { describe, it, expect, vi } from 'vitest';
import { withRetry } from '../../src/utils/retry.js';

describe('withRetry', () => {
  it('resolves with the result on first-try success and calls fn once', async () => {
    const fn = vi.fn().mockResolvedValueOnce('ok');
    const result = await withRetry(fn, { maxAttempts: 3, baseDelayMs: 5, jitterMs: 1 });
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries on failure and succeeds on a later attempt', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('transient failure'))
      .mockResolvedValueOnce('recovered');

    const result = await withRetry(fn, { maxAttempts: 3, baseDelayMs: 5, jitterMs: 1 });

    expect(result).toBe('recovered');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('throws the last error once maxAttempts is exhausted', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('always fails'));

    await expect(
      withRetry(fn, { maxAttempts: 2, baseDelayMs: 1, jitterMs: 1 }),
    ).rejects.toThrow('always fails');

    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('stops retrying early when shouldRetry returns false', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('fatal, do not retry'));
    const shouldRetry = vi.fn().mockReturnValue(false);

    await expect(
      withRetry(fn, { maxAttempts: 5, baseDelayMs: 1, jitterMs: 1, shouldRetry }),
    ).rejects.toThrow('fatal, do not retry');

    // fn should only have been called once — shouldRetry aborted before attempt 2
    expect(fn).toHaveBeenCalledTimes(1);
    expect(shouldRetry).toHaveBeenCalledTimes(1);
  });

  it('passes the error and attempt number to shouldRetry', async () => {
    const error = new Error('boom');
    const fn = vi.fn().mockRejectedValue(error);
    const shouldRetry = vi.fn().mockReturnValue(false);

    await expect(
      withRetry(fn, { maxAttempts: 4, baseDelayMs: 1, jitterMs: 1, shouldRetry }),
    ).rejects.toThrow('boom');

    expect(shouldRetry).toHaveBeenCalledWith(error, 0);
  });
});
