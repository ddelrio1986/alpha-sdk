/**
 * @group unit
 * Tests for PulseerSdkError construction and behaviour.
 */
import { describe, it, expect } from 'vitest';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';

describe('PulseerSdkError', () => {
  it('constructs with code and message', () => {
    const error = new PulseerSdkError(ErrorCode.INVALID_CONFIG, 'Bad config');
    expect(error.code).toBe(ErrorCode.INVALID_CONFIG);
    expect(error.message).toBe('Bad config');
    expect(error.name).toBe('PulseerSdkError');
  });

  it('is an instance of Error', () => {
    const error = new PulseerSdkError(ErrorCode.INTERNAL_ERROR, 'oops');
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(PulseerSdkError);
  });

  it('carries meta context', () => {
    const error = new PulseerSdkError(
      ErrorCode.VALIDATION_FAILED,
      'Schema mismatch',
      { context: { field: 'horizonUrl' }, httpStatus: 400 },
    );
    expect(error.meta.context?.['field']).toBe('horizonUrl');
    expect(error.meta.httpStatus).toBe(400);
  });

  it('toJSON includes all fields', () => {
    const error = new PulseerSdkError(ErrorCode.PARSE_ERROR, 'parse fail');
    const json = error.toJSON();
    expect(json['code']).toBe(ErrorCode.PARSE_ERROR);
    expect(json['message']).toBe('parse fail');
    expect(json['name']).toBe('PulseerSdkError');
  });

  it('PulseerSdkError.is() type guard works', () => {
    const error = new PulseerSdkError(ErrorCode.INTERNAL_ERROR, 'x');
    expect(PulseerSdkError.is(error)).toBe(true);
    expect(PulseerSdkError.is(new Error('plain'))).toBe(false);
    expect(PulseerSdkError.is(null)).toBe(false);
  });
});
