import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export interface RewardBadgeProps {
  rewardType: string;
  status: 'available' | 'redeemed' | 'expired';
  expiresAt?: string;
}

export function RewardBadge({ rewardType, status, expiresAt }: RewardBadgeProps) {
  return (
    <View style={[styles.badge, styles[status]]}>
      <Text style={styles.icon}>🎁</Text>
      <Text style={styles.type}>{rewardType}</Text>
      <Text style={styles.status}>{status}</Text>
      {expiresAt && status === 'available' && (
        <Text style={styles.expires}>Expires: {new Date(expiresAt).toLocaleDateString()}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    margin: 4,
  },
  available: { backgroundColor: '#E8F5E9' },
  redeemed: { backgroundColor: '#E3F2FD', opacity: 0.7 },
  expired: { backgroundColor: '#FFEBEE', opacity: 0.5 },
  icon: { fontSize: 24 },
  type: { fontSize: 14, fontWeight: '600', marginTop: 4 },
  status: { fontSize: 12, color: '#666', marginTop: 2 },
  expires: { fontSize: 10, color: '#999', marginTop: 2 },
});
