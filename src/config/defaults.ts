/**
 * @module config/defaults
 * @description SDK-wide default configuration values.
 */

/** Default Horizon polling interval in milliseconds. */
export const DEFAULT_POLL_INTERVAL_MS = 5_000;

/** Default maximum ledger pages to retrieve per poll cycle. */
export const DEFAULT_MAX_LEDGER_PAGES = 200;

/** Default maximum retry attempts for transient network failures. */
export const DEFAULT_MAX_RETRIES = 3;

/** Default base delay (ms) for exponential-backoff retry sequences. */
export const DEFAULT_RETRY_BASE_DELAY_MS = 500;

/** Default maximum jitter (ms) added to backoff delays to prevent thundering herd. */
export const DEFAULT_RETRY_JITTER_MS = 250;

/** Default maximum ledger age (seconds) before the health monitor raises a staleness alert. */
export const DEFAULT_MAX_LEDGER_AGE_SECONDS = 120;

/** Default log level. */
export const DEFAULT_LOG_LEVEL = 'info' as const;

/** Default connection timeout for outbound HTTP requests (ms). */
export const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;

/** Default number of events returned per contract event page request. */
export const DEFAULT_EVENT_PAGE_LIMIT = 200;

/** Default cursor persistence file path (relative to cwd). */
export const DEFAULT_CURSOR_FILE_PATH = '.pulseer-cursor.json';
