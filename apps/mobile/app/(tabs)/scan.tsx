import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { QRScanner } from '../../components/QRScanner';

type ScanMode = 'qr' | 'nfc';

export default function ScanScreen() {
  const [mode, setMode] = useState<ScanMode>('qr');

  const handleScanResult = (data: string) => {
    router.push({
      pathname: '/stamp/confirm',
      params: { data },
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.modeSelector}>
        <TouchableOpacity
          style={[styles.modeButton, mode === 'qr' && styles.modeButtonActive]}
          onPress={() => setMode('qr')}
        >
          <Text
            style={[
              styles.modeButtonText,
              mode === 'qr' && styles.modeButtonTextActive,
            ]}
          >
            QR Code
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.modeButton,
            mode === 'nfc' && styles.modeButtonActive,
          ]}
          onPress={() => setMode('nfc')}
        >
          <Text
            style={[
              styles.modeButtonText,
              mode === 'nfc' && styles.modeButtonTextActive,
            ]}
          >
            NFC
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.scanArea}>
        {mode === 'qr' ? (
          <QRScanner onScan={handleScanResult} />
        ) : (
          <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1 }}>
            <Text style={{ color: '#999', fontSize: 18 }}>NFC — Coming soon</Text>
          </View>
        )}
      </View>

      <Text style={styles.hint}>
        {mode === 'qr'
          ? 'Point your camera at the QR code'
          : 'Hold your phone near the NFC tag'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  modeSelector: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    justifyContent: 'center',
  },
  modeButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  modeButtonActive: {
    backgroundColor: '#4F46E5',
  },
  modeButtonText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    fontWeight: '600',
  },
  modeButtonTextActive: {
    color: '#ffffff',
  },
  scanArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hint: {
    color: '#ffffff',
    textAlign: 'center',
    fontSize: 16,
    padding: 24,
    paddingBottom: 40,
  },
});
