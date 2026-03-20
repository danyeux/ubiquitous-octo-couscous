import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useNFC } from '../hooks/useNFC';

export interface NFCReaderProps {
  onRead: (data: string) => void;
}

export function NFCReader({ onRead }: NFCReaderProps) {
  const { isScanning, error, startScan } = useNFC({
    onTagRead: (tagData) => {
      const nfcUrl = `https://bonuscard.app/nfc?uid=${tagData.uid}&ctr=${tagData.counter.toString(16)}&cmac=${tagData.cmac}`;
      onRead(nfcUrl);
    },
  });

  return (
    <View style={styles.container}>
      {isScanning ? (
        <>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.text}>Hold your phone near the NFC tag...</Text>
        </>
      ) : error ? (
        <>
          <Text style={styles.error}>{error}</Text>
          <TouchableOpacity style={styles.button} onPress={startScan}>
            <Text style={styles.buttonText}>Try Again</Text>
          </TouchableOpacity>
        </>
      ) : (
        <TouchableOpacity style={styles.button} onPress={startScan}>
          <Text style={styles.buttonText}>Tap to Scan NFC</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  text: { fontSize: 16, color: '#666', marginTop: 16, textAlign: 'center' },
  error: { fontSize: 14, color: '#D32F2F', textAlign: 'center', marginBottom: 16 },
  button: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingHorizontal: 32,
    paddingVertical: 14,
  },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
