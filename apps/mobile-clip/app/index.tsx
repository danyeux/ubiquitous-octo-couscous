import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;
const APP_STORE_URL = 'https://apps.apple.com/app/bonuscard/id000000000';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getDeviceUUID(): string {
  if (!(globalThis as any).__deviceUUID) {
    (globalThis as any).__deviceUUID = generateUUID();
  }
  return (globalThis as any).__deviceUUID;
}

interface NfcParams {
  uid: string;
  counter: number;
  cmac: string;
}

function parseUrlParams(url: string): NfcParams | null {
  try {
    const parsed = new URL(url);
    const uid = parsed.searchParams.get('uid');
    const ctr = parsed.searchParams.get('ctr');
    const cmac = parsed.searchParams.get('cmac');
    if (!uid || !ctr || !cmac) return null;
    return { uid, counter: parseInt(ctr, 16), cmac };
  } catch {
    return null;
  }
}

export default function ClipIndex() {
  const [stamps, setStamps] = useState(0);
  const [totalStamps, setTotalStamps] = useState(8);
  const [businessName, setBusinessName] = useState('BonusCard Business');
  const [loading, setLoading] = useState(true);
  const [collecting, setCollecting] = useState(false);
  const [nfcParams, setNfcParams] = useState<NfcParams | null>(null);
  const deviceId = getDeviceUUID();

  // Parse NFC params from App Clip invocation URL
  useEffect(() => {
    async function handleUrl() {
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        const params = parseUrlParams(initialUrl);
        if (params) setNfcParams(params);
      }
    }
    handleUrl();

    const subscription = Linking.addEventListener('url', ({ url }) => {
      const params = parseUrlParams(url);
      if (params) setNfcParams(params);
    });

    return () => subscription.remove();
  }, []);

  // Fetch existing card progress and program info
  useEffect(() => {
    if (!nfcParams) {
      setLoading(false);
      return;
    }

    async function fetchProgress() {
      try {
        // Look up the NFC tag to find program info
        const { data: nfcTag } = await supabase
          .from('nfc_tags')
          .select('program_id, loyalty_programs (name, stamp_target, businesses (name))')
          .eq('uid', nfcParams!.uid)
          .single();

        if (nfcTag) {
          const program = nfcTag.loyalty_programs as any;
          const business = program?.businesses as any;
          setBusinessName(business?.name ?? 'BonusCard Business');
          setTotalStamps(program?.stamp_target ?? 8);

          // Check existing card for this device
          const { data: card } = await supabase
            .from('customer_cards')
            .select('current_stamps')
            .eq('program_id', nfcTag.program_id)
            .eq('device_id', deviceId)
            .maybeSingle();

          if (card) {
            setStamps(card.current_stamps ?? 0);
          }
        }
      } catch {
        // Silently fall back to defaults
      } finally {
        setLoading(false);
      }
    }

    fetchProgress();
  }, [nfcParams, deviceId]);

  const handleCollectStamp = async () => {
    if (!nfcParams || collecting) return;

    setCollecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('collect-nfc', {
        body: {
          uid: nfcParams.uid,
          counter: nfcParams.counter,
          cmac: nfcParams.cmac,
          device_id: deviceId,
        },
      });

      if (!error && data) {
        setStamps(data.stamp_count ?? stamps + 1);
      }
    } catch {
      // Fallback: optimistic local increment
      if (stamps < totalStamps) {
        setStamps((prev) => prev + 1);
      }
    } finally {
      setCollecting(false);
    }
  };

  const handleDownloadApp = () => {
    Linking.openURL(APP_STORE_URL);
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.businessName}>{businessName}</Text>
        <Text style={styles.subtitle}>Loyalty Card</Text>
      </View>

      <View style={styles.stampGrid}>
        {Array.from({ length: totalStamps }).map((_, index) => (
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
        {stamps} / {totalStamps} stamps collected
      </Text>

      {stamps >= totalStamps && (
        <View style={styles.rewardBanner}>
          <Text style={styles.rewardText}>Reward unlocked!</Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.collectButton, collecting && styles.collectButtonDisabled]}
        onPress={handleCollectStamp}
        disabled={stamps >= totalStamps || collecting || !nfcParams}
      >
        <Text style={styles.collectButtonText}>
          {collecting ? 'Collecting...' : 'Collect Stamp'}
        </Text>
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
  collectButtonDisabled: {
    opacity: 0.6,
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
