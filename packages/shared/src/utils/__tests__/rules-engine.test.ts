import { describe, it, expect } from 'vitest';
import { evaluateRules, matchCondition, executeAction, type RuleContext } from '../rules-engine';
import type { Rule, RuleCondition, RuleAction } from '../../types/rules';

const baseContext: RuleContext = {
  visit_count: 5,
  stamps_collected: 3,
  points_balance: 100,
  day_of_week: 1, // Monday
  hour_of_day: 14,
  collection_method: 'nfc',
  customer_tags: ['vip', 'regular'],
};

function makeRule(overrides: Partial<Rule> = {}): Rule {
  return {
    id: 'rule-1',
    name: 'Test Rule',
    conditions: [],
    actions: [],
    priority: 10,
    is_active: true,
    ...overrides,
  };
}

describe('matchCondition', () => {
  it('matches eq operator', () => {
    expect(matchCondition({ field: 'collection_method', operator: 'eq', value: 'nfc' }, baseContext)).toBe(true);
    expect(matchCondition({ field: 'collection_method', operator: 'eq', value: 'qr' }, baseContext)).toBe(false);
  });

  it('matches neq operator', () => {
    expect(matchCondition({ field: 'collection_method', operator: 'neq', value: 'qr' }, baseContext)).toBe(true);
    expect(matchCondition({ field: 'collection_method', operator: 'neq', value: 'nfc' }, baseContext)).toBe(false);
  });

  it('matches gt operator', () => {
    expect(matchCondition({ field: 'visit_count', operator: 'gt', value: 4 }, baseContext)).toBe(true);
    expect(matchCondition({ field: 'visit_count', operator: 'gt', value: 5 }, baseContext)).toBe(false);
  });

  it('matches gte operator', () => {
    expect(matchCondition({ field: 'visit_count', operator: 'gte', value: 5 }, baseContext)).toBe(true);
    expect(matchCondition({ field: 'visit_count', operator: 'gte', value: 6 }, baseContext)).toBe(false);
  });

  it('matches lt operator', () => {
    expect(matchCondition({ field: 'visit_count', operator: 'lt', value: 6 }, baseContext)).toBe(true);
    expect(matchCondition({ field: 'visit_count', operator: 'lt', value: 5 }, baseContext)).toBe(false);
  });

  it('matches lte operator', () => {
    expect(matchCondition({ field: 'visit_count', operator: 'lte', value: 5 }, baseContext)).toBe(true);
    expect(matchCondition({ field: 'visit_count', operator: 'lte', value: 4 }, baseContext)).toBe(false);
  });

  it('matches in operator', () => {
    expect(matchCondition({ field: 'collection_method', operator: 'in', value: ['nfc', 'qr'] }, baseContext)).toBe(true);
    expect(matchCondition({ field: 'collection_method', operator: 'in', value: ['qr', 'manual'] }, baseContext)).toBe(false);
  });

  it('matches not_in operator', () => {
    expect(matchCondition({ field: 'collection_method', operator: 'not_in', value: ['qr', 'manual'] }, baseContext)).toBe(true);
    expect(matchCondition({ field: 'collection_method', operator: 'not_in', value: ['nfc', 'qr'] }, baseContext)).toBe(false);
  });

  it('matches contains operator on array fields', () => {
    expect(matchCondition({ field: 'customer_tags', operator: 'contains', value: 'vip' }, baseContext)).toBe(true);
    expect(matchCondition({ field: 'customer_tags', operator: 'contains', value: 'new' }, baseContext)).toBe(false);
  });

  it('returns false for unknown operators', () => {
    expect(matchCondition({ field: 'visit_count', operator: 'regex' as any, value: '.*' }, baseContext)).toBe(false);
  });

  it('returns false for gt on non-numeric fields', () => {
    expect(matchCondition({ field: 'collection_method', operator: 'gt', value: 5 }, baseContext)).toBe(false);
  });
});

describe('evaluateRules', () => {
  it('returns empty results for no rules', () => {
    const result = evaluateRules([], baseContext);
    expect(result.matched_rules).toEqual([]);
    expect(result.actions_to_execute).toEqual([]);
  });

  it('skips inactive rules', () => {
    const rule = makeRule({ is_active: false, conditions: [] });
    const result = evaluateRules([rule], baseContext);
    expect(result.matched_rules).toHaveLength(0);
  });

  it('matches rules with no conditions (always match)', () => {
    const rule = makeRule({ conditions: [], actions: [{ type: 'add_stamps', params: { amount: 1 } }] });
    const result = evaluateRules([rule], baseContext);
    expect(result.matched_rules).toHaveLength(1);
    expect(result.actions_to_execute).toHaveLength(1);
  });

  it('matches rules where all conditions pass', () => {
    const rule = makeRule({
      conditions: [
        { field: 'collection_method', operator: 'eq', value: 'nfc' },
        { field: 'visit_count', operator: 'gte', value: 5 },
      ],
      actions: [{ type: 'add_stamps', params: { amount: 2 } }],
    });
    const result = evaluateRules([rule], baseContext);
    expect(result.matched_rules).toHaveLength(1);
  });

  it('rejects rules where any condition fails', () => {
    const rule = makeRule({
      conditions: [
        { field: 'collection_method', operator: 'eq', value: 'nfc' },
        { field: 'visit_count', operator: 'gte', value: 10 },
      ],
    });
    const result = evaluateRules([rule], baseContext);
    expect(result.matched_rules).toHaveLength(0);
  });

  it('evaluates rules in priority order (highest first)', () => {
    const lowPriority = makeRule({ id: 'low', priority: 1, actions: [{ type: 'add_stamps', params: { amount: 1 } }] });
    const highPriority = makeRule({ id: 'high', priority: 100, actions: [{ type: 'add_points', params: { amount: 50 } }] });
    const result = evaluateRules([lowPriority, highPriority], baseContext);
    expect(result.matched_rules[0]!.id).toBe('high');
    expect(result.matched_rules[1]!.id).toBe('low');
  });

  it('collects actions from multiple matching rules', () => {
    const rule1 = makeRule({ id: 'r1', actions: [{ type: 'add_stamps', params: { amount: 1 } }] });
    const rule2 = makeRule({ id: 'r2', actions: [{ type: 'add_points', params: { amount: 10 } }] });
    const result = evaluateRules([rule1, rule2], baseContext);
    expect(result.actions_to_execute).toHaveLength(2);
  });
});

describe('executeAction', () => {
  it('executes add_stamps action', () => {
    const action: RuleAction = { type: 'add_stamps', params: { amount: 3 } };
    const result = executeAction(action, baseContext);
    expect(result.success).toBe(true);
    expect(result.result?.stamps_to_add).toBe(3);
  });

  it('defaults add_stamps amount to 1', () => {
    const action: RuleAction = { type: 'add_stamps', params: {} };
    const result = executeAction(action, baseContext);
    expect(result.success).toBe(true);
    expect(result.result?.stamps_to_add).toBe(1);
  });

  it('executes add_points action', () => {
    const action: RuleAction = { type: 'add_points', params: { amount: 50 } };
    const result = executeAction(action, baseContext);
    expect(result.success).toBe(true);
    expect(result.result?.points_to_add).toBe(50);
  });

  it('executes multiply_points action', () => {
    const action: RuleAction = { type: 'multiply_points', params: { multiplier: 2 } };
    const result = executeAction(action, baseContext);
    expect(result.success).toBe(true);
    expect(result.result?.multiplier).toBe(2);
    expect(result.result?.points_to_add).toBe(100); // 100 * (2-1)
  });

  it('executes grant_reward action', () => {
    const action: RuleAction = { type: 'grant_reward', params: { reward_template_id: 'tmpl-1' } };
    const result = executeAction(action, baseContext);
    expect(result.success).toBe(true);
    expect(result.result?.reward_template_id).toBe('tmpl-1');
  });

  it('fails grant_reward without template id', () => {
    const action: RuleAction = { type: 'grant_reward', params: {} };
    const result = executeAction(action, baseContext);
    expect(result.success).toBe(false);
    expect(result.error).toContain('reward_template_id');
  });

  it('executes send_notification action', () => {
    const action: RuleAction = { type: 'send_notification', params: { message: 'Hello!', notification_type: 'promo' } };
    const result = executeAction(action, baseContext);
    expect(result.success).toBe(true);
    expect(result.result?.message).toBe('Hello!');
    expect(result.result?.notification_type).toBe('promo');
  });

  it('returns error for unknown action type', () => {
    const action = { type: 'unknown_action', params: {} } as any;
    const result = executeAction(action, baseContext);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Unknown action type');
  });
});
