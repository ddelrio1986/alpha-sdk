/**
 * @group unit
 * Tests for the RuleEvaluationService generic engine.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { RuleEvaluationService } from '../../src/services/RuleEvaluationService.js';
import type { RuleDefinition } from '../../src/models/rule.js';
import pino from 'pino';

const logger = pino({ level: 'silent' });

interface TestInput { value: number }

const alwaysMatchRule: RuleDefinition<TestInput> = {
  code: 'ALWAYS_MATCH',
  name: 'Always fires',
  defaultSeverity: 'low',
  evaluate: (input) => ({
    matched: true,
    ruleCode: 'ALWAYS_MATCH',
    severity: 'low',
    title: 'Always matched',
    description: `Value was ${input.value}`,
    context: { value: input.value },
  }),
};

const neverMatchRule: RuleDefinition<TestInput> = {
  code: 'NEVER_MATCH',
  name: 'Never fires',
  defaultSeverity: 'info',
  evaluate: () => ({ matched: false }),
};

const throwingRule: RuleDefinition<TestInput> = {
  code: 'THROWING_RULE',
  name: 'Throws',
  defaultSeverity: 'critical',
  evaluate: () => { throw new Error('rule exploded'); },
};

describe('RuleEvaluationService', () => {
  let engine: RuleEvaluationService<TestInput>;

  beforeEach(() => {
    engine = new RuleEvaluationService<TestInput>(logger);
  });

  it('returns zero matches with no rules', () => {
    const report = engine.evaluate({ value: 42 });
    expect(report.evaluated).toBe(0);
    expect(report.matchCount).toBe(0);
    expect(report.matched).toHaveLength(0);
  });

  it('returns a match for always-matching rule', () => {
    engine.register(alwaysMatchRule);
    const report = engine.evaluate({ value: 10 });
    expect(report.matchCount).toBe(1);
    expect(report.matched[0]?.matched).toBe(true);
  });

  it('returns no match for never-matching rule', () => {
    engine.register(neverMatchRule);
    const report = engine.evaluate({ value: 10 });
    expect(report.matchCount).toBe(0);
  });

  it('isolates throwing rules — other rules still evaluate', () => {
    engine.register(throwingRule, alwaysMatchRule);
    const report = engine.evaluate({ value: 5 });
    expect(report.matchCount).toBe(1); // alwaysMatchRule still runs
  });

  it('clear() removes all registered rules', () => {
    engine.register(alwaysMatchRule, neverMatchRule);
    engine.clear();
    const report = engine.evaluate({ value: 1 });
    expect(report.evaluated).toBe(0);
  });

  it('getRuleCodes() returns all registered codes', () => {
    engine.register(alwaysMatchRule, neverMatchRule);
    expect(engine.getRuleCodes()).toEqual(['ALWAYS_MATCH', 'NEVER_MATCH']);
  });
});
