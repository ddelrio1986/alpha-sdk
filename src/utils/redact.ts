/**
 * @module utils/redact
 * @description Masks sensitive configuration values before they reach log output.
 * Ensures URL credentials and API tokens never appear in plaintext logs.
 *
 * SECURITY: This utility is a hard requirement of the SDK's security model.
 * All user-supplied config must be passed through `redactConfig` before logging.
 */

const SENSITIVE_KEYS: ReadonlySet<string> = new Set([
  'apiKey',
  'apikey',
  'api_key',
  'token',
  'accessToken',
  'access_token',
  'secret',
  'password',
  'passphrase',
  'privateKey',
  'private_key',
  'mnemonic',
  'seed',
  'authorization',
  'Authorization',
]);

const REDACTED = '[REDACTED]';

/**
 * Recursively redact sensitive keys from an object.
 * Returns a new object — does not mutate the input.
 *
 * @param obj - The object to redact.
 * @returns A new object with sensitive values replaced by `[REDACTED]`.
 */
export function redactObject(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key)) {
      result[key] = REDACTED;
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = redactObject(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }

  return result;
}

/**
 * Strip URL credentials (username:password@) from a URL string.
 * Returns the sanitised URL, or the original string if parsing fails.
 *
 * @param url - The URL string to sanitise.
 * @returns The URL with credentials removed, or the original string if it isn't a valid URL.
 */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) {
      parsed.username = '';
      parsed.password = '';
      return parsed.toString();
    }
    return url;
  } catch {
    return url;
  }
}

/**
 * Redact a client configuration object for safe log output.
 * Strips URL credentials and masks any sensitive key names.
 *
 * @param config - The configuration object to redact.
 * @returns A new object safe to include in log output.
 */
export function redactConfig(config: Record<string, unknown>): Record<string, unknown> {
  const intermediate = redactObject(config);

  // Additionally sanitise URL fields
  const urlKeys = ['horizonUrl', 'sorobanRpcUrl', 'url', 'endpoint'];
  for (const key of urlKeys) {
    const val = intermediate[key];
    if (typeof val === 'string') {
      intermediate[key] = redactUrl(val);
    }
  }

  return intermediate;
}
