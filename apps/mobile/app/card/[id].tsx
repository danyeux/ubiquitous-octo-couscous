import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { StampGrid } from '../../components/StampGrid';
import { RewardBadge } from '../../components/RewardBadge';
import { useStamps } from '../../hooks/useStamps';
import { useRewards } from '../../hooks/useRewards';

export default function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCard, loading: stampsLoading } = useStamps();
  const { rewards, loading: rewardsLoading } = useRewards(id);

  const card = getCard(id);
  const loading = stampsLoading || rewardsLoading;

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  if (!card) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Card not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.businessName}>{card.businessName}</Text>
        <Text style={styles.progress}>
          {card.currentStamps} / {card.totalStamps} stamps
        </Text>
      </View>

      <View style={styles.gridContainer}>
        <StampGrid
          total={card.totalStamps}
          filled={card.currentStamps}
          columns={5}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Reward</Text>
        <Text style={styles.rewardDescription}>{card.rewardDescription}</Text>
      </View>

      {rewards.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Available Rewards</Text>
          {rewards.map((reward) => (
            <TouchableOpacity
              key={reward.id}
              style={styles.rewardItem}
              onPress={() => router.push(`/reward/${reward.id}`)}
            >
              <RewardBadge
                title={reward.title}
                status={reward.status}
                expiresAt={reward.expiresAt}
              />
            </TouchableOpacity>
          ))}
        </View>
      )}

      <TouchableOpacity
        style={styles.scanButton}
        onPress={() => router.push('/(tabs)/scan')}
      >
        <Text style={styles.scanButtonText}>Collect Stamp</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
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
  header: {
    backgroundColor: '#4F46E5',
    padding: 24,
    alignItems: 'center',
  },
  businessName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  progress: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 8,
  },
  gridContainer: {
    backgroundColor: '#ffffff',
    margin: 16,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  rewardDescription: {
    fontSize: 16,
    color: '#4b5563',
    lineHeight: 24,
  },
  rewardItem: {
    marginBottom: 8,
  },
  scanButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    alignItems: 'center',
    marginBottom: 32,
  },
  scanButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
