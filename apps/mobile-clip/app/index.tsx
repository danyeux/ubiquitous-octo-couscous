import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Platform,
} from 'react-native';

const TOTAL_STAMPS = 8;
const DEVICE_UUID_KEY = '@bonuscard_device_uuid';
const APP_STORE_URL = 'https://apps.apple.com/app/bonuscard/id000000000';

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getDeviceUUID(): string {
  // In a real implementation, this would use AsyncStorage or SecureStore
  // For the App Clip, we generate a stable UUID per session
  if (!(globalThis as any).__deviceUUID) {
    (globalThis as any).__deviceUUID = generateUUID();
  }
  return (globalThis as any).__deviceUUID;
}

export default function ClipIndex() {
  const [stamps, setStamps] = useState(0);
  const [businessName, setBusinessName] = useState('BonusCard Business');
  const deviceId = getDeviceUUID();

  useEffect(() => {
    // In production, fetch stamp count from Supabase using deviceId
    // For now, start with 0 stamps
  }, [deviceId]);

  const handleCollectStamp = () => {
    if (stamps < TOTAL_STAMPS) {
      setStamps((prev) => prev + 1);
    }
  };

  const handleDownloadApp = () => {
    Linking.openURL(APP_STORE_URL);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.businessName}>{businessName}</Text>
        <Text style={styles.subtitle}>Loyalty Card</Text>
      </View>

      <View style={styles.stampGrid}>
        {Array.from({ length: TOTAL_STAMPS }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.stampSlot,
              index < stamps && styles.stampCollected,
            ]}
          >
            <Text style={styles.stampIcon}>
              {index < stamps ? '\u2713' : String(index + 1)}
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.progress}>
        {stamps} / {TOTAL_STAMPS} stamps collected
      </Text>

      {stamps >= TOTAL_STAMPS && (
        <View style={styles.rewardBanner}>
          <Text style={styles.rewardText}>Reward unlocked!</Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.collectButton}
        onPress={handleCollectStamp}
        disabled={stamps >= TOTAL_STAMPS}
      >
        <Text style={styles.collectButtonText}>Collect Stamp</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.downloadCta} onPress={handleDownloadApp}>
        <Text style={styles.downloadCtaText}>Download Full App</Text>
        <Text style={styles.downloadCtaSubtext}>
          Track all your cards, earn more rewards
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  businessName: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1A1A2E',
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 4,
  },
  stampGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 24,
    maxWidth: 280,
  },
  stampSlot: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
  },
  stampCollected: {
    backgroundColor: '#6C63FF',
    borderColor: '#6C63FF',
  },
  stampIcon: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  progress: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 24,
  },
  rewardBanner: {
    backgroundColor: '#ECFDF5',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginBottom: 16,
  },
  rewardText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#059669',
  },
  collectButton: {
    backgroundColor: '#6C63FF',
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 12,
    marginBottom: 24,
  },
  collectButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  downloadCta: {
    borderWidth: 1,
    borderColor: '#6C63FF',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
  },
  downloadCtaText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6C63FF',
  },
  downloadCtaSubtext: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
});
