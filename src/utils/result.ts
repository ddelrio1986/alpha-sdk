/**
 * @module utils/result
 * @description Railway-oriented Result<T, E> monad for fallible operations.
 * Avoids throwing across module boundaries; callers decide how to handle errors.
 */

/** Successful result. */
export interface Ok<T> {
  /** Discriminant — always `true` for a successful result. */
  readonly ok: true;
  /** The successful value. */
  readonly value: T;
}

/** Failed result. */
export interface Err<E> {
  /** Discriminant — always `false` for a failed result. */
  readonly ok: false;
  /** The error value. */
  readonly error: E;
}

/** Union of Ok and Err. */
export type Result<T, E = Error> = Ok<T> | Err<E>;

/**
 * Construct an Ok result.
 *
 * @param value - The successful value to wrap.
 */
export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

/**
 * Construct an Err result.
 *
 * @param error - The error value to wrap.
 */
export function err<E>(error: E): Err<E> {
  return { ok: false, error };
}

/**
 * Wrap an async operation in a Result, catching thrown errors.
 * @param fn - Async function that may throw.
 * @returns Resolved Ok(value) or Err(error).
 */
export async function tryAsync<T, E = Error>(
  fn: () => Promise<T>,
): Promise<Result<T, E>> {
  try {
    return ok(await fn());
  } catch (e) {
    return err(e as E);
  }
}

/**
 * Map the Ok value of a Result, leaving Err unchanged.
 *
 * @param result - The Result to transform.
 * @param fn - Mapping function applied to the Ok value.
 * @returns A new Result with the mapped value, or the original Err.
 */
export function mapOk<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  return result.ok ? ok(fn(result.value)) : result;
}

/**
 * Unwrap an Ok result or throw a provided error.
 *
 * @param result - The Result to unwrap.
 * @returns The Ok value.
 * @throws Re-throws the wrapped `error` value if `result` is an Err.
 */
export function unwrapOrThrow<T, E extends Error>(result: Result<T, E>): T {
  if (result.ok) return result.value;
  throw result.error;
}
