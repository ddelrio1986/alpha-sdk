/**
 * @module mocks/MockPulseerClient
 * @description In-memory mock of PulseerClient for unit testing consumers.
 * Avoids any real network calls.
 */

import type { HealthReport } from '../models/health.js';
import type { AccountActivityRecord } from '../models/account.js';
import type { RuleDefinition } from '../models/rule.js';
import {
  fixtureHealthReport,
  fixtureAccountSnapshot,
  fixtureAccountActivity,
  fixtureSorobanEvent,
  fixtureTransaction,
} from './fixtures.js';

/**
 * In-memory mock/test-double for `PulseerClient`. Mirrors its public factory
 * methods and `checkHealth()` convenience method, but performs no real network
 * calls — every method resolves immediately with deterministic fixture data.
 *
 * @remarks
 * Mock — use `simulate()` on the returned monitors to trigger registered
 * handlers in tests instead of waiting on real polling.
 */
export class MockPulseerClient {
  /** Fake resolved network configuration, matching the shape of the real client's `networkConfig` getter. */
  readonly networkConfig = { network: 'testnet', horizonUrl: 'mock://horizon', sorobanRpcUrl: 'mock://soroban' };

  /**
   * Mock of `PulseerClient.checkHealth()`. Performs no network calls.
   *
   * @returns A promise resolving to a fixture `HealthReport`.
   */
  async checkHealth(): Promise<HealthReport> {
    return fixtureHealthReport();
  }

  /**
   * Mock of `PulseerClient.accountMonitor()`. Performs no network calls.
   *
   * @param _config - Accepted for API compatibility; ignored by the mock.
   * @returns A new `MockAccountMonitor` instance.
   */
  accountMonitor(_config: { monitorId: string; accountIds: string[] }): MockAccountMonitor {
    return new MockAccountMonitor();
  }

  /**
   * Mock of `PulseerClient.contractMonitor()`. Performs no network calls.
   *
   * @param _config - Accepted for API compatibility; ignored by the mock.
   * @returns A new `MockContractMonitor` instance.
   */
  contractMonitor(_config: { monitorId: string; contractId: string }): MockContractMonitor {
    return new MockContractMonitor();
  }

  /**
   * Mock of `PulseerClient.healthMonitor()`. Performs no network calls.
   *
   * @param _config - Accepted for API compatibility; ignored by the mock.
   * @returns A new `MockHealthMonitor` instance.
   */
  healthMonitor(_config: { monitorId: string }): MockHealthMonitor {
    return new MockHealthMonitor();
  }
}

/**
 * In-memory mock/test-double for `AccountMonitor`. Mirrors its public API
 * (`onOperations`, `start`, `stop`, `isRunning`) but never polls Horizon.
 *
 * @remarks
 * Mock — does not call the network; use `simulate()` to trigger the
 * registered handler in tests.
 */
export class MockAccountMonitor {
  private _handler: ((accountId: string, ops: ReturnType<typeof fixtureAccountSnapshot>[]) => void) | null = null;
  /** True once `start()` has been called and `stop()` has not. */
  isRunning = false;

  /**
   * Mock of `AccountMonitor.onOperations()`. Registers the handler invoked by `simulate()`.
   *
   * @param handler - Callback to invoke with a fake account ID and operations list.
   * @returns `this`, for chaining.
   */
  onOperations(handler: typeof this._handler): this {
    this._handler = handler;
    return this;
  }

  /** Mock of `AccountMonitor.start()`. Sets `isRunning` to `true`; does not poll. */
  async start(): Promise<void> {
    this.isRunning = true;
  }

  /** Mock of `AccountMonitor.stop()`. Sets `isRunning` to `false`. */
  stop(): void {
    this.isRunning = false;
  }

  /** Simulate an activity event (for testing). */
  async simulate(): Promise<void> {
    if (this._handler) {
      await this._handler(fixtureAccountSnapshot().accountId, []);
    }
  }
}

/**
 * In-memory mock/test-double for `ContractMonitor`. Mirrors its public API
 * (`onEvents`, `start`, `stop`, `isRunning`) but never polls Soroban RPC.
 *
 * @remarks
 * Mock — does not call the network; use `simulate()` to trigger the
 * registered handler in tests.
 */
export class MockContractMonitor {
  private _handler: ((events: ReturnType<typeof fixtureSorobanEvent>[]) => void) | null = null;
  /** True once `start()` has been called and `stop()` has not. */
  isRunning = false;

  /**
   * Mock of `ContractMonitor.onEvents()`. Registers the handler invoked by `simulate()`.
   *
   * @param handler - Callback to invoke with a fake list of Soroban events.
   * @returns `this`, for chaining.
   */
  onEvents(handler: typeof this._handler): this {
    this._handler = handler;
    return this;
  }

  /** Mock of `ContractMonitor.start()`. Sets `isRunning` to `true`; does not poll. */
  async start(): Promise<void> { this.isRunning = true; }
  /** Mock of `ContractMonitor.stop()`. Sets `isRunning` to `false`. */
  stop(): void { this.isRunning = false; }

  /** Simulate a contract event batch (for testing). */
  async simulate(): Promise<void> {
    if (this._handler) await this._handler([fixtureSorobanEvent()]);
  }
}

/**
 * In-memory mock/test-double for `HealthMonitor`. Mirrors its public API
 * (`onReport`, `start`, `stop`, `runOnce`, `isRunning`) but never checks
 * real Horizon/Soroban RPC health.
 *
 * @remarks
 * Mock — does not call the network; use `simulate()` to trigger the
 * registered handler in tests.
 */
export class MockHealthMonitor {
  private _handler: ((report: HealthReport) => void) | null = null;
  /** True once `start()` has been called and `stop()` has not. */
  isRunning = false;

  /**
   * Mock of `HealthMonitor.onReport()`. Registers the handler invoked by `simulate()`.
   *
   * @param handler - Callback to invoke with a fake `HealthReport`.
   * @returns `this`, for chaining.
   */
  onReport(handler: typeof this._handler): this {
    this._handler = handler;
    return this;
  }

  /** Mock of `HealthMonitor.start()`. Sets `isRunning` to `true`; does not check anything. */
  async start(): Promise<void> { this.isRunning = true; }
  /** Mock of `HealthMonitor.stop()`. Sets `isRunning` to `false`. */
  stop(): void { this.isRunning = false; }

  /**
   * Mock of `HealthMonitor.runOnce()`. Performs no network calls.
   *
   * @returns A promise resolving to a fixture `HealthReport`.
   */
  async runOnce(): Promise<HealthReport> { return fixtureHealthReport(); }

  /** Simulate a health report emission (for testing). */
  async simulate(): Promise<void> {
    if (this._handler) await this._handler(fixtureHealthReport());
  }
}
