import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';

export interface NFCReaderProps {
  isScanning: boolean;
  onTagRead?: (tagData: { uid: string; cmac: string; counter: number }) => void;
  error?: string;
}

export function NFCReader({ isScanning, error }: NFCReaderProps) {
  return (
    <View style={styles.container}>
      {isScanning ? (
        <>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.text}>Hold your phone near the NFC tag...</Text>
        </>
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <Text style={styles.text}>Tap to start scanning</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  text: { fontSize: 16, color: '#666', marginTop: 16, textAlign: 'center' },
  error: { fontSize: 14, color: '#D32F2F', textAlign: 'center' },
});
