import { z } from 'zod';
import { RULE_OPERATORS, RULE_ACTION_TYPES, RULE_CONDITION_FIELDS } from '../constants/rules';

export const ruleConditionSchema = z.object({
  field: z.enum(RULE_CONDITION_FIELDS),
  operator: z.enum(RULE_OPERATORS),
  value: z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.string()),
  ]),
});

export const ruleActionSchema = z.object({
  type: z.enum(RULE_ACTION_TYPES),
  params: z.record(z.unknown()),
});

export const ruleSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  conditions: z.array(ruleConditionSchema).min(1),
  actions: z.array(ruleActionSchema).min(1),
  priority: z.number().int().min(0).max(100).default(0),
  is_active: z.boolean().default(true),
});

export type RuleSchemaType = z.infer<typeof ruleSchema>;
export type RuleConditionSchemaType = z.infer<typeof ruleConditionSchema>;
export type RuleActionSchemaType = z.infer<typeof ruleActionSchema>;
