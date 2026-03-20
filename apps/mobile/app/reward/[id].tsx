import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useRewards } from '../../hooks/useRewards';

export default function RewardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getReward, redeemReward } = useRewards();
  const [redeeming, setRedeeming] = useState(false);

  const reward = getReward(id);

  if (!reward) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Reward not found</Text>
      </View>
    );
  }

  const handleRedeem = () => {
    Alert.alert(
      'Redeem Reward',
      `Are you sure you want to redeem "${reward.title}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Redeem',
          onPress: async () => {
            setRedeeming(true);
            try {
              await redeemReward(id);
              Alert.alert('Success', 'Reward redeemed! Show this screen to the staff.', [
                { text: 'OK', onPress: () => router.back() },
              ]);
            } catch {
              Alert.alert('Error', 'Could not redeem reward. Please try again.');
            } finally {
              setRedeeming(false);
            }
          },
        },
      ]
    );
  };

  const isExpired = reward.expiresAt
    ? new Date(reward.expiresAt) < new Date()
    : false;
  const isRedeemed = reward.status === 'redeemed';
  const canRedeem = !isExpired && !isRedeemed;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconContainer}>
          <Ionicons
            name={isRedeemed ? 'checkmark-circle' : 'gift'}
            size={64}
            color={isRedeemed ? '#10b981' : '#4F46E5'}
          />
        </View>

        <Text style={styles.title}>{reward.title}</Text>
        <Text style={styles.businessName}>{reward.businessName}</Text>
        <Text style={styles.description}>{reward.description}</Text>

        {reward.expiresAt && (
          <Text style={[styles.expiry, isExpired && styles.expiryExpired]}>
            {isExpired
              ? 'Expired'
              : `Expires: ${new Date(reward.expiresAt).toLocaleDateString()}`}
          </Text>
        )}

        {isRedeemed && (
          <View style={styles.redeemedBadge}>
            <Text style={styles.redeemedText}>Redeemed</Text>
          </View>
        )}
      </View>

      {canRedeem && (
        <TouchableOpacity
          style={[styles.redeemButton, redeeming && styles.buttonDisabled]}
          onPress={handleRedeem}
          disabled={redeeming}
        >
          {redeeming ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.redeemButtonText}>Redeem Now</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
    padding: 16,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#6b7280',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  iconContainer: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    textAlign: 'center',
  },
  businessName: {
    fontSize: 16,
    color: '#4F46E5',
    marginTop: 8,
    fontWeight: '500',
  },
  description: {
    fontSize: 16,
    color: '#4b5563',
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 24,
  },
  expiry: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 16,
  },
  expiryExpired: {
    color: '#ef4444',
    fontWeight: '600',
  },
  redeemedBadge: {
    marginTop: 20,
    backgroundColor: '#d1fae5',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  redeemedText: {
    color: '#059669',
    fontWeight: '600',
    fontSize: 14,
  },
  redeemButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  redeemButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
});
