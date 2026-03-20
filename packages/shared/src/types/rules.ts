export type RuleCondition = {
  field: string;
  operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'not_in' | 'contains';
  value: string | number | boolean | string[];
};

export type RuleAction = {
  type: 'add_stamps' | 'add_points' | 'multiply_points' | 'grant_reward' | 'send_notification';
  params: Record<string, unknown>;
};

export type Rule = {
  id: string;
  name: string;
  description?: string;
  conditions: RuleCondition[];
  actions: RuleAction[];
  priority: number;
  is_active: boolean;
};

export type RuleSet = {
  program_id: string;
  rules: Rule[];
};
