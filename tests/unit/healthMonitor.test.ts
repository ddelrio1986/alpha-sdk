/**
 * @group unit
 * Tests for HealthMonitor: aggregation of Horizon/Soroban health checks,
 * staleness detection, error containment, and the report/poll lifecycle.
 *
 * HealthMonitor takes `horizon`/`soroban` as plain constructor options (no
 * internal construction), so these tests build lightweight fakes exposing
 * only `healthCheck()` — the single method HealthMonitor calls on each.
 */
import { describe, it, expect, vi } from 'vitest';
import pino from 'pino';
import { HealthMonitor } from '../../src/client/HealthMonitor.js';
import type { HorizonProvider } from '../../src/client/HorizonProvider.js';
import type { SorobanRpcProvider } from '../../src/client/SorobanRpcProvider.js';
import { nowUnix } from '../../src/utils/time.js';

const logger = pino({ level: 'silent' });

interface HorizonHealth {
  latencyMs: number;
  latestLedgerClosedAt: number;
  sequence: number;
}

interface SorobanHealth {
  latencyMs: number;
  latestLedger: number;
  protocolVersion: number;
}

/** Builds a fake HorizonProvider exposing only `healthCheck()`. */
function fakeHorizon(result: HorizonHealth | Error): HorizonProvider {
  const healthCheck = result instanceof Error
    ? vi.fn().mockRejectedValue(result)
    : vi.fn().mockResolvedValue(result);
  return { healthCheck } as unknown as HorizonProvider;
}

/** Builds a fake SorobanRpcProvider exposing only `healthCheck()`. */
function fakeSoroban(result: SorobanHealth | Error): SorobanRpcProvider {
  const healthCheck = result instanceof Error
    ? vi.fn().mockRejectedValue(result)
    : vi.fn().mockResolvedValue(result);
  return { healthCheck } as unknown as SorobanRpcProvider;
}

const HEALTHY_HORIZON: HorizonHealth = { latencyMs: 50, latestLedgerClosedAt: nowUnix(), sequence: 1000 };
const HEALTHY_SOROBAN: SorobanHealth = { latencyMs: 40, latestLedger: 1000, protocolVersion: 21 };

function makeMonitor(opts: {
  horizon: HorizonProvider;
  soroban: SorobanRpcProvider;
  maxLedgerAgeSeconds?: number;
  checkIntervalMs?: number;
}): HealthMonitor {
  return new HealthMonitor({
    config: { monitorId: 'test-health', checkIntervalMs: opts.checkIntervalMs },
    horizon: opts.horizon,
    soroban: opts.soroban,
    maxLedgerAgeSeconds: opts.maxLedgerAgeSeconds ?? 120,
    logger,
  });
}

describe('HealthMonitor', () => {
  describe('runOnce', () => {
    it('returns a healthy overall report when both checks succeed and the ledger is fresh', async () => {
      const monitor = makeMonitor({
        horizon: fakeHorizon(HEALTHY_HORIZON),
        soroban: fakeSoroban(HEALTHY_SOROBAN),
        maxLedgerAgeSeconds: 120,
      });

      const report = await monitor.runOnce();

      expect(report.overallStatus).toBe('healthy');
      expect(report.checks).toHaveLength(2);
      expect(report.checks.find((c) => c.component === 'horizon')?.status).toBe('healthy');
      expect(report.checks.find((c) => c.component === 'soroban-rpc')?.status).toBe('healthy');
      expect(report.latestLedgerSequence).toBe(1000);
      expect(report.ledgerAgeSeconds).not.toBeNull();
      expect(report.reportedAt).toBeTypeOf('string');
    });

    it('marks the horizon component degraded (not unhealthy) when the ledger is stale', async () => {
      const staleClosedAt = nowUnix() - 1_000;
      const monitor = makeMonitor({
        horizon: fakeHorizon({ latencyMs: 50, latestLedgerClosedAt: staleClosedAt, sequence: 999 }),
        soroban: fakeSoroban(HEALTHY_SOROBAN),
        maxLedgerAgeSeconds: 60,
      });

      const report = await monitor.runOnce();

      const horizonCheck = report.checks.find((c) => c.component === 'horizon');
      expect(horizonCheck?.status).toBe('degraded');
      expect(horizonCheck?.message).toContain('threshold: 60s');
      expect(report.overallStatus).toBe('degraded');
    });

    it('marks the horizon component unhealthy when horizon.healthCheck() rejects, without throwing', async () => {
      const monitor = makeMonitor({
        horizon: fakeHorizon(new Error('Horizon unreachable')),
        soroban: fakeSoroban(HEALTHY_SOROBAN),
      });

      const report = await monitor.runOnce();

      const horizonCheck = report.checks.find((c) => c.component === 'horizon');
      expect(horizonCheck).toMatchObject({
        component: 'horizon',
        status: 'unhealthy',
        message: 'Horizon unreachable',
        latencyMs: 0,
      });
      expect(report.overallStatus).toBe('unhealthy');
    });

    it('marks the soroban-rpc component unhealthy when soroban.healthCheck() rejects, without throwing', async () => {
      const monitor = makeMonitor({
        horizon: fakeHorizon(HEALTHY_HORIZON),
        soroban: fakeSoroban(new Error('RPC down')),
      });

      const report = await monitor.runOnce();

      const sorobanCheck = report.checks.find((c) => c.component === 'soroban-rpc');
      expect(sorobanCheck).toMatchObject({
        component: 'soroban-rpc',
        status: 'unhealthy',
        message: 'RPC down',
        latencyMs: 0,
      });
      expect(report.overallStatus).toBe('unhealthy');
    });

    it('gives unhealthy priority over degraded when aggregating status', async () => {
      const staleClosedAt = nowUnix() - 1_000;
      const monitor = makeMonitor({
        horizon: fakeHorizon({ latencyMs: 50, latestLedgerClosedAt: staleClosedAt, sequence: 999 }),
        soroban: fakeSoroban(new Error('RPC down')),
        maxLedgerAgeSeconds: 60,
      });

      const report = await monitor.runOnce();

      expect(report.checks.find((c) => c.component === 'horizon')?.status).toBe('degraded');
      expect(report.checks.find((c) => c.component === 'soroban-rpc')?.status).toBe('unhealthy');
      expect(report.overallStatus).toBe('unhealthy');
    });

    it('never throws to the caller — resolves even when both checks reject', async () => {
      const monitor = makeMonitor({
        horizon: fakeHorizon(new Error('h down')),
        soroban: fakeSoroban(new Error('s down')),
      });

      await expect(monitor.runOnce()).resolves.toBeDefined();
      const report = await monitor.runOnce();
      expect(report.overallStatus).toBe('unhealthy');
    });
  });

  describe('latestReport', () => {
    it('is null before any check has run', () => {
      const monitor = makeMonitor({ horizon: fakeHorizon(HEALTHY_HORIZON), soroban: fakeSoroban(HEALTHY_SOROBAN) });
      expect(monitor.latestReport).toBeNull();
    });

    it('is populated with the most recent report after runOnce()', async () => {
      const monitor = makeMonitor({ horizon: fakeHorizon(HEALTHY_HORIZON), soroban: fakeSoroban(HEALTHY_SOROBAN) });
      const report = await monitor.runOnce();
      expect(monitor.latestReport).toEqual(report);
    });
  });

  describe('onReport / start / stop', () => {
    it('invokes the registered handler once with the report, then stops cleanly', async () => {
      const monitor = makeMonitor({ horizon: fakeHorizon(HEALTHY_HORIZON), soroban: fakeSoroban(HEALTHY_SOROBAN) });
      const handler = vi.fn();
      monitor.onReport(handler);

      await monitor.start();
      monitor.stop();

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler.mock.calls[0]?.[0]).toMatchObject({ overallStatus: 'healthy' });
    });

    it('completes a full start/stop cycle without throwing even when both checks fail', async () => {
      const monitor = makeMonitor({
        horizon: fakeHorizon(new Error('h down')),
        soroban: fakeSoroban(new Error('s down')),
      });
      const handler = vi.fn();
      monitor.onReport(handler);

      await expect(monitor.start()).resolves.toBeUndefined();
      monitor.stop();

      expect(handler).toHaveBeenCalledTimes(1);
      expect(monitor.latestReport?.overallStatus).toBe('unhealthy');
    });

    it('completes a full start/stop cycle without throwing when only one check fails', async () => {
      const monitor = makeMonitor({
        horizon: fakeHorizon(HEALTHY_HORIZON),
        soroban: fakeSoroban(new Error('s down')),
      });

      await expect(monitor.start()).resolves.toBeUndefined();
      monitor.stop();

      expect(monitor.latestReport?.overallStatus).toBe('unhealthy');
    });

    it('onReport returns the monitor instance for chaining', () => {
      const monitor = makeMonitor({ horizon: fakeHorizon(HEALTHY_HORIZON), soroban: fakeSoroban(HEALTHY_SOROBAN) });
      expect(monitor.onReport(vi.fn())).toBe(monitor);
    });
  });
});
