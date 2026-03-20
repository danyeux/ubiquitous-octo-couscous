/**
 * Rules engine for evaluating loyalty program rules.
 * Determines stamp/point value based on configured business rules.
 */

export interface RuleContext {
  programId: string;
  source: string;
  timestamp: Date;
  metadata: Record<string, unknown>;
  currentStamps: number;
  currentPoints: number;
}

export interface RuleResult {
  value: number;
  rewardTriggered: boolean;
  rewardType?: string;
}

export interface Rule {
  id: string;
  type: 'multiplier' | 'bonus' | 'threshold' | 'time_window';
  condition: Record<string, unknown>;
  action: Record<string, unknown>;
  priority: number;
}

export async function evaluateRules(
  rules: Rule[],
  context: RuleContext,
): Promise<RuleResult> {
  let value = 1;
  let rewardTriggered = false;
  let rewardType: string | undefined;

  const sortedRules = [...rules].sort((a, b) => a.priority - b.priority);

  for (const rule of sortedRules) {
    if (matchCondition(rule, context)) {
      const result = applyAction(rule, value);
      value = result.value;
    }
  }

  // TODO: Check reward threshold based on program type
  // If stamps >= target, trigger reward

  return { value, rewardTriggered, rewardType };
}

function matchCondition(rule: Rule, context: RuleContext): boolean {
  // TODO: Implement condition matching
  return true;
}

function applyAction(rule: Rule, currentValue: number): { value: number } {
  switch (rule.type) {
    case 'multiplier':
      return { value: currentValue * ((rule.action as { factor: number }).factor ?? 1) };
    case 'bonus':
      return { value: currentValue + ((rule.action as { bonus: number }).bonus ?? 0) };
    default:
      return { value: currentValue };
  }
}
