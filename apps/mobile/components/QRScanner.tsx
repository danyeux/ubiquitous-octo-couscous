import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export interface QRScannerProps {
  isActive: boolean;
  onScan?: (data: string) => void;
  error?: string;
}

export function QRScanner({ isActive, error }: QRScannerProps) {
  // TODO: Integrate expo-camera for QR scanning
  return (
    <View style={styles.container}>
      {isActive ? (
        <>
          <View style={styles.viewfinder} />
          <Text style={styles.text}>Point camera at QR code</Text>
        </>
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <Text style={styles.text}>Camera permission required</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: 16 },
  viewfinder: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderRadius: 16,
    backgroundColor: '#000',
  },
  text: { fontSize: 16, color: '#666', marginTop: 16 },
  error: { fontSize: 14, color: '#D32F2F' },
});
