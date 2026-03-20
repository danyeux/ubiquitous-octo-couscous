/**
 * Rules engine for evaluating loyalty program automation rules.
 *
 * Processes rule sets against collection events to determine
 * bonus stamps, point multipliers, auto-rewards, etc.
 */

import type { Rule, RuleCondition, RuleAction } from '../types/rules';

export interface RuleContext {
  visit_count: number;
  stamps_collected: number;
  points_balance: number;
  day_of_week: number;
  hour_of_day: number;
  collection_method: string;
  customer_tags: string[];
  [key: string]: unknown;
}

export interface RuleEvaluationResult {
  matched_rules: Rule[];
  actions_to_execute: RuleAction[];
}

/**
 * Evaluates a set of rules against the given context.
 * Rules are evaluated in priority order (highest first).
 *
 * TODO: Implement full rule evaluation with short-circuit logic.
 */
export function evaluateRules(rules: Rule[], context: RuleContext): RuleEvaluationResult {
  const activeRules = rules
    .filter((r) => r.is_active)
    .sort((a, b) => b.priority - a.priority);

  const matchedRules: Rule[] = [];
  const actionsToExecute: RuleAction[] = [];

  for (const rule of activeRules) {
    const allConditionsMet = rule.conditions.every((condition) =>
      matchCondition(condition, context)
    );

    if (allConditionsMet) {
      matchedRules.push(rule);
      actionsToExecute.push(...rule.actions);
    }
  }

  return {
    matched_rules: matchedRules,
    actions_to_execute: actionsToExecute,
  };
}

/**
 * Evaluates a single condition against the context.
 *
 * TODO: Implement all operator types fully.
 */
export function matchCondition(condition: RuleCondition, context: RuleContext): boolean {
  const fieldValue = context[condition.field];

  switch (condition.operator) {
    case 'eq':
      return fieldValue === condition.value;
    case 'neq':
      return fieldValue !== condition.value;
    case 'gt':
      return typeof fieldValue === 'number' && fieldValue > (condition.value as number);
    case 'gte':
      return typeof fieldValue === 'number' && fieldValue >= (condition.value as number);
    case 'lt':
      return typeof fieldValue === 'number' && fieldValue < (condition.value as number);
    case 'lte':
      return typeof fieldValue === 'number' && fieldValue <= (condition.value as number);
    case 'in':
      return Array.isArray(condition.value) && condition.value.includes(String(fieldValue));
    case 'not_in':
      return Array.isArray(condition.value) && !condition.value.includes(String(fieldValue));
    case 'contains':
      return Array.isArray(fieldValue) && fieldValue.includes(condition.value);
    default:
      return false;
  }
}

/**
 * Executes a rule action and returns the result.
 *
 * TODO: Implement action execution with side-effect handling.
 */
export function executeAction(
  action: RuleAction,
  context: RuleContext
): { success: boolean; result?: Record<string, unknown>; error?: string } {
  // TODO: Implement action execution
  // Each action type should produce a specific result:
  // - add_stamps: { stamps_to_add: number }
  // - add_points: { points_to_add: number }
  // - multiply_points: { multiplier: number }
  // - grant_reward: { reward_template_id: string }
  // - send_notification: { notification_type: string, message: string }
  void action;
  void context;
  return { success: false, error: 'Action execution not yet implemented' };
}
