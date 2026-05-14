/**
 * @module models/rule
 * @description Domain types for alert rules evaluated by the rule engine.
 */

/** Severity levels for alert rules (ordered lowest → highest). */
export type RuleSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

/** Numeric severity scores for comparisons (higher = more severe). */
export const SEVERITY_SCORES: Record<RuleSeverity, number> = {
  info: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

/** The result of evaluating a single rule against an input. */
export type RuleResult =
  | { readonly matched: false }
  | {
      readonly matched: true;
      readonly ruleCode: string;
      readonly severity: RuleSeverity;
      readonly title: string;
      readonly description: string;
      readonly context: Record<string, unknown>;
    };

/** A rule definition registered with the rule engine. */
export interface RuleDefinition<TInput> {
  /** Unique rule code (e.g. "LARGE_TRANSFER", "HIGH_FAILED_TX_RATIO"). */
  readonly code: string;
  /** Human-readable rule name. */
  readonly name: string;
  /** Default severity if the rule fires. */
  readonly defaultSeverity: RuleSeverity;
  /** The evaluation function — pure, side-effect-free. */
  readonly evaluate: (input: TInput) => RuleResult;
}
