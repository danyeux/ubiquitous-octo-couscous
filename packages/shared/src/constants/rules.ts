export const MAX_RULES_PER_PROGRAM = 20;

export const RULE_TYPES = [
  'stamp_bonus',
  'points_multiplier',
  'auto_reward',
  'notification',
  'threshold',
] as const;

export type RuleType = typeof RULE_TYPES[number];

export const RULE_OPERATORS = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'in',
  'not_in',
  'contains',
] as const;

export type RuleOperator = typeof RULE_OPERATORS[number];

export const RULE_ACTION_TYPES = [
  'add_stamps',
  'add_points',
  'multiply_points',
  'grant_reward',
  'send_notification',
] as const;

export type RuleActionType = typeof RULE_ACTION_TYPES[number];

export const RULE_CONDITION_FIELDS = [
  'visit_count',
  'stamps_collected',
  'points_balance',
  'day_of_week',
  'hour_of_day',
  'collection_method',
  'customer_tag',
] as const;

export type RuleConditionField = typeof RULE_CONDITION_FIELDS[number];
