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
 */
export function executeAction(
  action: RuleAction,
  context: RuleContext
): { success: boolean; result?: Record<string, unknown>; error?: string } {
  switch (action.type) {
    case 'add_stamps': {
      const amount = typeof action.params.amount === 'number' ? action.params.amount : 1;
      return {
        success: true,
        result: { stamps_to_add: amount },
      };
    }
    case 'add_points': {
      const amount = typeof action.params.amount === 'number' ? action.params.amount : 0;
      return {
        success: true,
        result: { points_to_add: amount },
      };
    }
    case 'multiply_points': {
      const multiplier = typeof action.params.multiplier === 'number' ? action.params.multiplier : 1;
      return {
        success: true,
        result: { multiplier, points_to_add: context.points_balance * (multiplier - 1) },
      };
    }
    case 'grant_reward': {
      const templateId = action.params.reward_template_id;
      if (typeof templateId !== 'string') {
        return { success: false, error: 'Missing reward_template_id' };
      }
      return {
        success: true,
        result: { reward_template_id: templateId },
      };
    }
    case 'send_notification': {
      const message = typeof action.params.message === 'string' ? action.params.message : '';
      const notificationType = typeof action.params.notification_type === 'string'
        ? action.params.notification_type
        : 'general';
      return {
        success: true,
        result: { notification_type: notificationType, message },
      };
    }
    default:
      return { success: false, error: `Unknown action type: ${(action as any).type}` };
  }
}
