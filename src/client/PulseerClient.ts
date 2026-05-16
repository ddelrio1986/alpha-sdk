/**
 * @module client/PulseerClient
 * @description Primary entry point for the Pulseer SDK.
 *
 * This client provides a unified interface for interacting with the Stellar and
 * Soroban networks. It handles configuration validation, provider initialisation,
 * and lifecycle management for all monitors and services.
 *
 * Validates configuration on construction, initialises providers, and exposes
 * typed factory methods for all monitors and services.
 *
 * @example
 * ```ts
 * const client = new PulseerClient({ network: 'testnet' });
 * const monitor = client.contractMonitor({ monitorId: 'amm', contractId: 'C...' });
 * await monitor.start();
 * ```
 */

import { HorizonProvider } from './HorizonProvider.js';
import { SorobanRpcProvider } from './SorobanRpcProvider.js';
import { AccountMonitor } from './AccountMonitor.js';
import { ContractMonitor } from './ContractMonitor.js';
import { EventMonitor } from './EventMonitor.js';
import { HealthMonitor } from './HealthMonitor.js';
import { SyncService } from './SyncService.js';
import { AlertService } from './AlertService.js';
import { ClientConfigSchema, type ClientConfigInput, type ClientConfig } from '../validation/client.js';
import { NETWORK_PRESETS } from '../config/networks.js';
import {
  DEFAULT_POLL_INTERVAL_MS,
  DEFAULT_MAX_LEDGER_AGE_SECONDS,
} from '../config/defaults.js';
import { createLogger } from '../utils/logger.js';
import { redactConfig } from '../utils/redact.js';
import { PulseerSdkError } from '../errors/PulseerSdkError.js';
import { ErrorCode } from '../errors/errorCodes.js';
import type { AccountMonitorConfig, ContractMonitorConfig, HealthMonitorConfig } from '../models/monitor.js';
import type { RuleDefinition } from '../models/rule.js';
import type { AccountActivityRecord } from '../models/account.js';
import type pino from 'pino';

/**
 * The primary SDK client. One instance per application is the recommended pattern.
 *
 * @remarks
 * SECURITY: This client is strictly read-only. No private key handling,
 * transaction signing, or fund movement is possible through this API.
 *
 * @public
 */
export class PulseerClient {
  private readonly config: ClientConfig;
  private readonly log: pino.Logger;

  /** 
   * Horizon REST API provider. 
   * Used for querying historical data and current network state from Stellar.
   */
  readonly horizon: HorizonProvider;

  /** 
   * Soroban JSON-RPC provider. 
   * Used for querying contract events and current contract state from Soroban.
   */
  readonly soroban: SorobanRpcProvider;

  /** 
   * Sync/cursor state manager shared across all monitors.
   * Ensures that ingestion progress is tracked consistently across restarts.
   */
  readonly syncService: SyncService;

  /** 
   * Alert evaluation and notification handoff service.
   * Processes activity records against active rules and dispatches alerts.
   */
  readonly alertService: AlertService;

  /**
   * Constructs a new PulseerClient instance.
   *
   * @param input - Client configuration parameters.
   * @param options - Optional overrides for custom rules and logging.
   * @throws {PulseerSdkError} if the configuration is invalid.
   */
  constructor(input: ClientConfigInput = {}, options: {
    customAlertRules?: readonly RuleDefinition<AccountActivityRecord>[];
    logger?: pino.Logger;
  } = {}) {
    // Validate configuration — throws ZodError with details if invalid
    const parsed = ClientConfigSchema.safeParse(input);
    if (!parsed.success) {
      throw new PulseerSdkError(
        ErrorCode.INVALID_CONFIG,
        `PulseerClient configuration is invalid: ${parsed.error.message}`,
        { context: { issues: parsed.error.issues } },
      );
    }

    this.config = parsed.data;

    // Initialise logger first so all downstream components can inherit it
    this.log = options.logger ?? createLogger(this.config.logLevel ?? 'info');
    this.log.info({ config: redactConfig(input as Record<string, unknown>) }, 'PulseerClient initialising');

    // Resolve network URLs: explicit config > network preset
    const preset = NETWORK_PRESETS[this.config.network];
    const horizonUrl = this.config.horizonUrl ?? preset.horizonUrl;
    const sorobanRpcUrl = this.config.sorobanRpcUrl ?? preset.sorobanRpcUrl;

    this.horizon = new HorizonProvider({
      horizonUrl,
      maxRetries: this.config.maxRetries,
      logger: this.log,
    });

    this.soroban = new SorobanRpcProvider({
      sorobanRpcUrl,
      maxRetries: this.config.maxRetries,
      logger: this.log,
    });

    this.syncService = new SyncService({ logger: this.log });

    this.alertService = new AlertService({
      logger: this.log,
      customRules: options.customAlertRules,
    });

    this.log.info({ network: this.config.network, horizonUrl: redactConfig({ horizonUrl }).horizonUrl }, 'PulseerClient ready');
  }

  /**
   * Create an AccountMonitor for one or more Stellar accounts.
   *
   * @param config - Monitoring parameters (monitorId, accountIds, etc.).
   * @returns A new AccountMonitor instance.
   */
  accountMonitor(config: AccountMonitorConfig): AccountMonitor {
    return new AccountMonitor({
      config,
      horizon: this.horizon,
      syncService: this.syncService,
      alertService: this.alertService,
      logger: this.log,
      pollIntervalMs: this.config.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS,
    });
  }

  /**
   * Create a ContractMonitor for a specific Soroban contract.
   *
   * @param config - Monitoring parameters (monitorId, contractId, etc.).
   * @returns A new ContractMonitor instance.
   */
  contractMonitor(config: ContractMonitorConfig): ContractMonitor {
    return new ContractMonitor({
      config,
      soroban: this.soroban,
      syncService: this.syncService,
      alertService: this.alertService,
      logger: this.log,
      pollIntervalMs: this.config.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS,
    });
  }

  /**
   * Create a generic EventMonitor for low-level Soroban event streaming.
   *
   * @param config - Monitoring parameters (monitorId, startLedger, etc.).
   * @returns A new EventMonitor instance.
   */
  eventMonitor(config: Parameters<typeof EventMonitor.prototype['onEvents']>[0] extends never ? never : {
    monitorId: string;
    startLedger?: number;
    pollIntervalMs?: number;
    contractIds?: readonly string[];
  }): EventMonitor {
    return new EventMonitor({
      config,
      soroban: this.soroban,
      logger: this.log,
      defaultPollIntervalMs: this.config.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS,
    });
  }

  /**
   * Create a HealthMonitor that checks Horizon and Soroban RPC freshness.
   *
   * @param config - Monitoring parameters (monitorId).
   * @returns A new HealthMonitor instance.
   */
  healthMonitor(config: HealthMonitorConfig): HealthMonitor {
    return new HealthMonitor({
      config,
      horizon: this.horizon,
      soroban: this.soroban,
      maxLedgerAgeSeconds: this.config.maxLedgerAgeSeconds ?? DEFAULT_MAX_LEDGER_AGE_SECONDS,
      logger: this.log,
    });
  }

  /**
   * Convenience: run a one-shot health check and return the report.
   *
   * @returns A promise resolving to a full HealthReport.
   */
  async checkHealth(): Promise<import('../models/health.js').HealthReport> {
    const monitor = this.healthMonitor({
      monitorId: 'pulseer-client-health-check',
    });
    return monitor.runOnce();
  }

  /**
   * Retrieves the resolved network configuration for this client instance.
   */
  get networkConfig(): { network: string; horizonUrl: string; sorobanRpcUrl: string } {
    const preset = NETWORK_PRESETS[this.config.network];
    return {
      network: this.config.network,
      horizonUrl: this.config.horizonUrl ?? preset.horizonUrl,
      sorobanRpcUrl: this.config.sorobanRpcUrl ?? preset.sorobanRpcUrl,
    };
  }
}
