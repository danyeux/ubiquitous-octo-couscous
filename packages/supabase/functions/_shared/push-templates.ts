/**
 * Push notification templates.
 * Returns i18n keys — the mobile app handles translation.
 */

export interface PushPayload {
  titleKey: string;
  bodyKey: string;
  data: Record<string, string>;
}

export function stampCollectedTemplate(
  businessName: string,
  currentStamps: number,
  targetStamps: number,
): PushPayload {
  return {
    titleKey: 'push.stamp_collected.title',
    bodyKey: 'push.stamp_collected.body',
    data: {
      businessName,
      currentStamps: String(currentStamps),
      targetStamps: String(targetStamps),
    },
  };
}

export function rewardEarnedTemplate(
  businessName: string,
  rewardType: string,
): PushPayload {
  return {
    titleKey: 'push.reward_earned.title',
    bodyKey: 'push.reward_earned.body',
    data: { businessName, rewardType },
  };
}

export function rewardExpiringTemplate(
  businessName: string,
  expiresIn: string,
): PushPayload {
  return {
    titleKey: 'push.reward_expiring.title',
    bodyKey: 'push.reward_expiring.body',
    data: { businessName, expiresIn },
  };
}
