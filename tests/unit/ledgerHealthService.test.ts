/**
 * @group unit
 * Tests for the LedgerHealthService — assesses ledger freshness across
 * Horizon and Soroban RPC.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LedgerHealthService } from '../../src/services/LedgerHealthService.js';
import type { HorizonProvider } from '../../src/client/HorizonProvider.js';
import type { SorobanRpcProvider } from '../../src/client/SorobanRpcProvider.js';
import { PulseerSdkError } from '../../src/errors/PulseerSdkError.js';
import { ErrorCode } from '../../src/errors/errorCodes.js';
import { ok, err } from '../../src/utils/result.js';
import pino from 'pino';

const logger = pino({ level: 'silent' });

describe('LedgerHealthService', () => {
  let fakeHorizon: { healthCheck: ReturnType<typeof vi.fn> };
  let fakeSoroban: { healthCheck: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    fakeHorizon = { healthCheck: vi.fn() };
    fakeSoroban = { healthCheck: vi.fn() };
  });

  const buildService = (maxLedgerAgeSeconds?: number) =>
    new LedgerHealthService(
      fakeHorizon as unknown as HorizonProvider,
      fakeSoroban as unknown as SorobanRpcProvider,
      logger,
      maxLedgerAgeSeconds !== undefined ? { maxLedgerAgeSeconds } : {},
    );

  describe('assessHealth() — status combinations', () => {
    it('reports overall healthy when both horizon and soroban checks succeed and are fresh', async () => {
      const now = Math.floor(Date.now() / 1000);
      fakeHorizon.healthCheck.mockResolvedValue({ latencyMs: 10, latestLedgerClosedAt: now, sequence: 1000 });
      fakeSoroban.healthCheck.mockResolvedValue({ latencyMs: 15, latestLedger: 1000, protocolVersion: 21 });

      const service = buildService();
      const result = await service.assessHealth();

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.overallStatus).toBe('healthy');
      expect(result.value.checks).toHaveLength(2);
      expect(result.value.checks.find((c) => c.component === 'horizon')?.status).toBe('healthy');
      expect(result.value.checks.find((c) => c.component === 'soroban-rpc')?.status).toBe('healthy');
      expect(result.value.latestLedgerSequence).toBe(1000);
      expect(result.value.ledgerAgeSeconds).not.toBeNull();
    });

    it('reports horizon degraded (and overall degraded) when the ledger age exceeds maxLedgerAgeSeconds', async () => {
      const now = Math.floor(Date.now() / 1000);
      const staleClosedAt = now - 100;
      fakeHorizon.healthCheck.mockResolvedValue({
        latencyMs: 10,
        latestLedgerClosedAt: staleClosedAt,
        sequence: 999,
      });
      fakeSoroban.healthCheck.mockResolvedValue({ latencyMs: 15, latestLedger: 999, protocolVersion: 21 });

      const service = buildService(5); // 100s age > 5s threshold
      const result = await service.assessHealth();

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.checks.find((c) => c.component === 'horizon')?.status).toBe('degraded');
      expect(result.value.checks.find((c) => c.component === 'soroban-rpc')?.status).toBe('healthy');
      expect(result.value.overallStatus).toBe('degraded');
    });

    it('reports a component unhealthy (and overall unhealthy) when one health check rejects', async () => {
      fakeHorizon.healthCheck.mockRejectedValue(new Error('horizon down'));
      fakeSoroban.healthCheck.mockResolvedValue({ latencyMs: 15, latestLedger: 1000, protocolVersion: 21 });

      const service = buildService();
      const result = await service.assessHealth();

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.checks.find((c) => c.component === 'horizon')?.status).toBe('unhealthy');
      expect(result.value.checks.find((c) => c.component === 'soroban-rpc')?.status).toBe('healthy');
      // unhealthy wins over healthy/degraded
      expect(result.value.overallStatus).toBe('unhealthy');
      expect(result.value.latestLedgerSequence).toBeNull();
      expect(result.value.ledgerAgeSeconds).toBeNull();
    });

    it('reports overall unhealthy when both health checks reject (unhealthy wins over degraded)', async () => {
      fakeHorizon.healthCheck.mockRejectedValue(new Error('horizon down'));
      fakeSoroban.healthCheck.mockRejectedValue(new Error('soroban down'));

      const service = buildService();
      const result = await service.assessHealth();

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.checks.find((c) => c.component === 'horizon')?.status).toBe('unhealthy');
      expect(result.value.checks.find((c) => c.component === 'soroban-rpc')?.status).toBe('unhealthy');
      expect(result.value.overallStatus).toBe('unhealthy');
      expect(result.value.latestLedgerSequence).toBeNull();
      expect(result.value.ledgerAgeSeconds).toBeNull();
    });

    it('reports soroban unhealthy (and overall unhealthy) when only the soroban check rejects', async () => {
      const now = Math.floor(Date.now() / 1000);
      fakeHorizon.healthCheck.mockResolvedValue({ latencyMs: 10, latestLedgerClosedAt: now, sequence: 1000 });
      fakeSoroban.healthCheck.mockRejectedValue(new Error('soroban down'));

      const service = buildService();
      const result = await service.assessHealth();

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('expected ok result');
      expect(result.value.checks.find((c) => c.component === 'horizon')?.status).toBe('healthy');
      expect(result.value.checks.find((c) => c.component === 'soroban-rpc')?.status).toBe('unhealthy');
      expect(result.value.overallStatus).toBe('unhealthy');
      // horizon still fulfilled, so latestLedgerSequence should be populated
      expect(result.value.latestLedgerSequence).toBe(1000);
    });

    it('never throws even when both underlying health checks reject', async () => {
      fakeHorizon.healthCheck.mockRejectedValue(new Error('boom'));
      fakeSoroban.healthCheck.mockRejectedValue(new Error('boom'));

      const service = buildService();
      await expect(service.assessHealth()).resolves.not.toThrow();
    });
  });

  describe('isFresh()', () => {
    it('returns true when overall status is healthy', async () => {
      const now = Math.floor(Date.now() / 1000);
      fakeHorizon.healthCheck.mockResolvedValue({ latencyMs: 10, latestLedgerClosedAt: now, sequence: 1000 });
      fakeSoroban.healthCheck.mockResolvedValue({ latencyMs: 15, latestLedger: 1000, protocolVersion: 21 });

      const service = buildService();
      expect(await service.isFresh()).toBe(true);
    });

    it('returns true when overall status is degraded (only unhealthy counts as not fresh)', async () => {
      const now = Math.floor(Date.now() / 1000);
      fakeHorizon.healthCheck.mockResolvedValue({ latencyMs: 10, latestLedgerClosedAt: now - 100, sequence: 999 });
      fakeSoroban.healthCheck.mockResolvedValue({ latencyMs: 15, latestLedger: 999, protocolVersion: 21 });

      const service = buildService(5);
      expect(await service.isFresh()).toBe(true);
    });

    it('returns false when overall status is unhealthy', async () => {
      fakeHorizon.healthCheck.mockRejectedValue(new Error('horizon down'));
      fakeSoroban.healthCheck.mockRejectedValue(new Error('soroban down'));

      const service = buildService();
      expect(await service.isFresh()).toBe(false);
    });

    it('returns false when assessHealth() itself resolves to an err Result', async () => {
      const service = buildService();
      vi.spyOn(service, 'assessHealth').mockResolvedValue(
        err(new PulseerSdkError(ErrorCode.INTERNAL_ERROR, 'boom')),
      );

      expect(await service.isFresh()).toBe(false);
    });

    it('returns true when assessHealth() resolves ok with a non-unhealthy status (spy sanity check)', async () => {
      const service = buildService();
      vi.spyOn(service, 'assessHealth').mockResolvedValue(
        ok({
          overallStatus: 'healthy',
          checks: [],
          reportedAt: new Date().toISOString(),
          latestLedgerSequence: 1,
          ledgerAgeSeconds: 1,
        }),
      );

      expect(await service.isFresh()).toBe(true);
    });
  });
});
