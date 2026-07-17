/**
 * @module services/RuleEvaluationService
 * @description Stateless rule evaluation engine.
 * Registers rule sets and evaluates them against typed inputs,
 * returning all matched results without side effects.
 */

import type { RuleDefinition, RuleResult } from '../models/rule.js';
import type pino from 'pino';

/** Result of evaluating all registered rules against a single input, returned by {@link RuleEvaluationService.evaluate}. */
export interface EvaluationReport<TInput> {
  /** The input value that was evaluated. */
  readonly input: TInput;
  /** Results for all rules that matched. */
  readonly matched: RuleResult[];
  /** Total number of registered rules evaluated. */
  readonly evaluated: number;
  /** Number of rules that matched. */
  readonly matchCount: number;
}

/**
 * Generic, stateless rule evaluation engine.
 * Rules are pure functions — no network calls, no mutations.
 *
 * @example
 * ```ts
 * const engine = new RuleEvaluationService<AccountActivityRecord>(logger);
 * engine.register(highOpCountRule);
 * const report = engine.evaluate(activityRecord);
 * ```
 */
export class RuleEvaluationService<TInput> {
  private readonly rules: RuleDefinition<TInput>[] = [];
  private readonly log: pino.Logger;

  /**
   * Constructs a new RuleEvaluationService instance.
   *
   * @param logger - Logger instance; a child logger scoped to this service is derived from it.
   */
  constructor(logger: pino.Logger) {
    this.log = logger.child({ service: 'RuleEvaluationService' });
  }

  /** Register one or more rules. */
  register(...rules: RuleDefinition<TInput>[]): this {
    this.rules.push(...rules);
    return this;
  }

  /** Remove all registered rules. */
  clear(): this {
    this.rules.length = 0;
    return this;
  }

  /** Return a list of all registered rule codes. */
  getRuleCodes(): string[] {
    return this.rules.map((r) => r.code);
  }

  /**
   * Evaluate all registered rules against `input`.
   * Returns an evaluation report with all matched results. Rule exceptions are
   * caught and logged internally, so a single broken rule cannot stop the
   * evaluation of the rest — this method never throws.
   *
   * @param input - The value to evaluate against all registered rules.
   * @returns An {@link EvaluationReport} containing the matched results and counts.
   */
  evaluate(input: TInput): EvaluationReport<TInput> {
    const matched: RuleResult[] = [];

    for (const rule of this.rules) {
      try {
        const result = rule.evaluate(input);
        if (result.matched) {
          matched.push(result);
          this.log.debug({ ruleCode: rule.code, severity: result.severity }, 'Rule matched');
        }
      } catch (err) {
        // Isolate rule failures — a broken rule should not stop other rules
        this.log.error({ err, ruleCode: rule.code }, 'Rule evaluation threw an error — skipping');
      }
    }

    return {
      input,
      matched,
      evaluated: this.rules.length,
      matchCount: matched.length,
    };
  }
}
