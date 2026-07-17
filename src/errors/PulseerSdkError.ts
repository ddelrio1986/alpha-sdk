/**
 * @module errors/PulseerSdkError
 * @description Base error class for all Pulseer SDK errors.
 * Extends native Error with a structured `code` field and optional `cause`.
 */

import type { ErrorCode } from './errorCodes.js';

/** Additional metadata carried by a PulseerSdkError. */
export interface PulseerSdkErrorMeta {
  /** HTTP status code if the error originated from an HTTP response. */
  readonly httpStatus?: number;
  /** Raw response body if available. */
  readonly responseBody?: string;
  /** Structured context data for debugging. */
  readonly context?: Record<string, unknown>;
}

/**
 * Base error class for all errors thrown by the Pulseer SDK.
 *
 * @example
 * ```ts
 * throw new PulseerSdkError(
 *   ErrorCode.INVALID_CONFIG,
 *   'horizonUrl is required when not using a preset network',
 * );
 * ```
 */
export class PulseerSdkError extends Error {
  /** Machine-readable error code for programmatic handling. */
  public readonly code: ErrorCode;

  /** Optional structured metadata for debugging. */
  public readonly meta: PulseerSdkErrorMeta;

  /**
   * Constructs a new PulseerSdkError instance.
   *
   * @param code - Machine-readable error code identifying the failure category.
   * @param message - Human-readable error message.
   * @param meta - Optional structured metadata (HTTP status, response body, context).
   * @param cause - Optional underlying error that triggered this one.
   */
  constructor(
    code: ErrorCode,
    message: string,
    meta: PulseerSdkErrorMeta = {},
    cause?: unknown,
  ) {
    super(message, { cause });
    this.name = 'PulseerSdkError';
    this.code = code;
    this.meta = meta;

    // Maintain proper prototype chain in transpiled environments
    Object.setPrototypeOf(this, PulseerSdkError.prototype);
  }

  /**
   * Returns a structured JSON representation for logging.
   */
  public toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      meta: this.meta,
      stack: this.stack,
    };
  }

  /**
   * Type guard — returns true if the given value is a PulseerSdkError.
   */
  public static is(value: unknown): value is PulseerSdkError {
    return value instanceof PulseerSdkError;
  }
}
