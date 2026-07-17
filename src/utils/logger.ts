/**
 * @module utils/logger
 * @description Structured logger built on pino with SDK-specific child bindings.
 */

import pino from 'pino';

/** Supported log levels. */
export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

/**
 * Create the root SDK logger. One instance is shared via the PulseerClient.
 * Child loggers inherit context bindings from the parent.
 *
 * @param level - Minimum log level to emit.
 * @param pretty - If true, use human-readable output (dev only; not for production).
 */
export function createLogger(level: LogLevel = 'info', pretty = false): pino.Logger {
  return pino({
    level,
    name: 'pulseer-sdk',
    ...(pretty
      ? {
          transport: {
            target: 'pino-pretty',
            options: { colorize: true, translateTime: 'SYS:standard' },
          },
        }
      : {}),
    serializers: {
      err: pino.stdSerializers.err,
      error: pino.stdSerializers.err,
    },
    base: { sdk: '@pulseer/sdk' },
  });
}

/** Module-scoped singleton used internally by the SDK if no external logger is provided. */
let _sdkLogger: pino.Logger | null = null;

/**
 * Initialise or replace the internal SDK logger.
 *
 * @param logger - The pino logger instance to use internally.
 */
export function setInternalLogger(logger: pino.Logger): void {
  _sdkLogger = logger;
}

/** Retrieve the internal SDK logger, creating a default one if needed. */
export function getInternalLogger(): pino.Logger {
  if (!_sdkLogger) {
    _sdkLogger = createLogger('info');
  }
  return _sdkLogger;
}
