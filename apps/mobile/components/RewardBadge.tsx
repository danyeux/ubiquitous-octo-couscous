import React from 'react';
import { View, Text } from 'react-native';
import { Chip } from 'heroui-native/chip';
import { Gift, CheckCircle, Clock } from 'phosphor-react-native';

export interface RewardBadgeProps {
  rewardType: string;
  status: 'available' | 'redeemed' | 'expired';
  expiresAt?: string;
}

const statusConfig = {
  available: { color: 'success' as const, iconColor: '#10b981' },
  redeemed: { color: 'default' as const, iconColor: '#6b7280' },
  expired: { color: 'danger' as const, iconColor: '#ef4444' },
};

const StatusIcon = ({ status, color }: { status: string; color: string }) => {
  switch (status) {
    case 'redeemed':
      return <CheckCircle size={24} color={color} weight="fill" />;
    case 'expired':
      return <Clock size={24} color={color} />;
    default:
      return <Gift size={24} color={color} weight="fill" />;
  }
};

export function RewardBadge({ rewardType, status, expiresAt }: RewardBadgeProps) {
  const config = statusConfig[status];

  return (
    <View className="flex-row items-center gap-3 p-3 rounded-xl bg-default/50">
      <StatusIcon status={status} color={config.iconColor} />
      <View className="flex-1">
        <Text className="text-sm font-semibold text-foreground">{rewardType}</Text>
        {expiresAt && status === 'available' && (
          <Text className="text-xs text-muted mt-0.5">
            Expires: {new Date(expiresAt).toLocaleDateString()}
          </Text>
        )}
      </View>
      <Chip color={config.color}>
        <Chip.Label>{status}</Chip.Label>
      </Chip>
    </View>
  );
}
