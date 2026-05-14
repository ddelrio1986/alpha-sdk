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

export class MockPulseerClient {
  readonly networkConfig = { network: 'testnet', horizonUrl: 'mock://horizon', sorobanRpcUrl: 'mock://soroban' };

  async checkHealth(): Promise<HealthReport> {
    return fixtureHealthReport();
  }

  accountMonitor(_config: { monitorId: string; accountIds: string[] }): MockAccountMonitor {
    return new MockAccountMonitor();
  }

  contractMonitor(_config: { monitorId: string; contractId: string }): MockContractMonitor {
    return new MockContractMonitor();
  }

  healthMonitor(_config: { monitorId: string }): MockHealthMonitor {
    return new MockHealthMonitor();
  }
}

export class MockAccountMonitor {
  private _handler: ((accountId: string, ops: ReturnType<typeof fixtureAccountSnapshot>[]) => void) | null = null;
  isRunning = false;

  onOperations(handler: typeof this._handler): this {
    this._handler = handler;
    return this;
  }

  async start(): Promise<void> {
    this.isRunning = true;
  }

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

export class MockContractMonitor {
  private _handler: ((events: ReturnType<typeof fixtureSorobanEvent>[]) => void) | null = null;
  isRunning = false;

  onEvents(handler: typeof this._handler): this {
    this._handler = handler;
    return this;
  }

  async start(): Promise<void> { this.isRunning = true; }
  stop(): void { this.isRunning = false; }

  async simulate(): Promise<void> {
    if (this._handler) await this._handler([fixtureSorobanEvent()]);
  }
}

export class MockHealthMonitor {
  private _handler: ((report: HealthReport) => void) | null = null;
  isRunning = false;

  onReport(handler: typeof this._handler): this {
    this._handler = handler;
    return this;
  }

  async start(): Promise<void> { this.isRunning = true; }
  stop(): void { this.isRunning = false; }

  async runOnce(): Promise<HealthReport> { return fixtureHealthReport(); }

  async simulate(): Promise<void> {
    if (this._handler) await this._handler(fixtureHealthReport());
  }
}
