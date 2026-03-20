import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useStampCollection } from '../../hooks/useStampCollection';

export default function StampConfirmScreen() {
  const { data } = useLocalSearchParams<{ data: string }>();
  const { stampInfo, collecting, collected, error, collectStamp } =
    useStampCollection(data);

  if (!data) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>No stamp data received</Text>
      </View>
    );
  }

  if (collecting) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>Collecting stamp...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Ionicons name="close-circle" size={64} color="#ef4444" />
        <Text style={styles.errorTitle}>Failed</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => router.back()}
        >
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (collected) {
    return (
      <View style={styles.centered}>
        <Ionicons name="checkmark-circle" size={80} color="#10b981" />
        <Text style={styles.successTitle}>Stamp Collected!</Text>
        <Text style={styles.businessName}>{stampInfo?.businessName}</Text>
        <Text style={styles.progressText}>
          {stampInfo?.currentStamps} / {stampInfo?.totalStamps} stamps
        </Text>
        {stampInfo?.rewardEarned && (
          <View style={styles.rewardEarned}>
            <Ionicons name="gift" size={24} color="#f59e0b" />
            <Text style={styles.rewardEarnedText}>You earned a reward!</Text>
          </View>
        )}
        <TouchableOpacity
          style={styles.doneButton}
          onPress={() => {
            if (stampInfo?.cardId) {
              router.replace(`/card/${stampInfo.cardId}`);
            } else {
              router.replace('/(tabs)/cards');
            }
          }}
        >
          <Text style={styles.doneButtonText}>View Card</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.centered}>
      <Ionicons name="help-circle" size={64} color="#4F46E5" />
      <Text style={styles.confirmTitle}>Collect Stamp?</Text>
      <Text style={styles.businessName}>{stampInfo?.businessName ?? 'Business'}</Text>
      <Text style={styles.confirmText}>
        You are about to collect a stamp at this business.
      </Text>
      <TouchableOpacity style={styles.confirmButton} onPress={collectStamp}>
        <Text style={styles.confirmButtonText}>Confirm</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.cancelButton}
        onPress={() => router.back()}
      >
        <Text style={styles.cancelButtonText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#f9fafb',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6b7280',
  },
  successTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#10b981',
    marginTop: 16,
  },
  confirmTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 16,
  },
  businessName: {
    fontSize: 18,
    color: '#4F46E5',
    fontWeight: '500',
    marginTop: 8,
  },
  progressText: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 8,
  },
  confirmText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 24,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ef4444',
    marginTop: 16,
  },
  errorText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 8,
  },
  rewardEarned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    padding: 16,
  },
  rewardEarnedText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#92400e',
  },
  confirmButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingHorizontal: 48,
    paddingVertical: 16,
    marginTop: 32,
    width: '100%',
    alignItems: 'center',
  },
  confirmButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  cancelButton: {
    marginTop: 16,
    padding: 12,
  },
  cancelButtonText: {
    color: '#6b7280',
    fontSize: 16,
  },
  doneButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingHorizontal: 48,
    paddingVertical: 16,
    marginTop: 32,
  },
  doneButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingHorizontal: 32,
    paddingVertical: 14,
    marginTop: 24,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
