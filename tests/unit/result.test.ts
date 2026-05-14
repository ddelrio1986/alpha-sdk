/**
 * @group unit
 * Tests for the Result<T, E> utility monad.
 */
import { describe, it, expect } from 'vitest';
import { ok, err, tryAsync, mapOk, unwrapOrThrow } from '../../src/utils/result.js';

describe('result utils', () => {
  it('ok() produces an Ok variant', () => {
    const r = ok(42);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe(42);
  });

  it('err() produces an Err variant', () => {
    const r = err(new Error('fail'));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toBe('fail');
  });

  it('tryAsync wraps a resolving promise in Ok', async () => {
    const r = await tryAsync(async () => 'hello');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe('hello');
  });

  it('tryAsync wraps a rejected promise in Err', async () => {
    const r = await tryAsync(async () => { throw new Error('boom'); });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toBe('boom');
  });

  it('mapOk transforms the value of an Ok result', () => {
    const r = mapOk(ok(10), (v) => v * 2);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe(20);
  });

  it('mapOk passes through an Err result unchanged', () => {
    const original = err<Error>(new Error('err'));
    const mapped = mapOk(original, (v: number) => v * 2);
    expect(mapped.ok).toBe(false);
  });

  it('unwrapOrThrow returns the value on Ok', () => {
    expect(unwrapOrThrow(ok('data'))).toBe('data');
  });

  it('unwrapOrThrow throws on Err', () => {
    expect(() => unwrapOrThrow(err(new Error('throw me')))).toThrow('throw me');
  });
});
