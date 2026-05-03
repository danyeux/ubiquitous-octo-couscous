import React, { useRef, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTranslation } from 'react-i18next';
import { useThemeColor } from '@/hooks/useThemeColor';

export interface QRScannerProps {
  enabled: boolean;
  onScan: (data: string) => void;
}

export function QRScanner({ enabled, onScan }: QRScannerProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const lastScan = useRef<number>(0);
  const hasAcceptedScan = useRef(false);
  const { t } = useTranslation();
  const mutedColor = useThemeColor('muted');
  const accentColor = useThemeColor('accent');

  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
  }, [permission, requestPermission]);

  useEffect(() => {
    if (!enabled) {
      lastScan.current = 0;
      hasAcceptedScan.current = false;
    }
  }, [enabled]);

  const handleBarCodeScanned = useCallback(
    ({ data }: { data: string }) => {
      if (!enabled || hasAcceptedScan.current || typeof data !== 'string') {
        return;
      }

      const normalizedData = data.trim();
      if (!normalizedData) {
        return;
      }

      const now = Date.now();
      if (now - lastScan.current < 1000) {
        return;
      }

      lastScan.current = now;
      hasAcceptedScan.current = true;
      onScan(normalizedData);
    },
    [enabled, onScan],
  );

  if (!permission) {
    return (
      <View style={styles.container}>
        <Text style={[styles.text, { color: mutedColor }]}>{t('common.loading')}</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={[styles.text, { color: mutedColor }]}>{t('scan.qr')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.cameraContainer}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={enabled ? handleBarCodeScanned : undefined}
      />
      <View style={styles.overlay}>
        <View style={[styles.viewfinder, { borderColor: accentColor }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: 16 },
  cameraContainer: { width: '100%', height: '100%' },
  text: { fontSize: 16, textAlign: 'center' },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinder: {
    width: 248,
    height: 248,
    borderWidth: 2,
    borderRadius: 16,
  },
});
