import React, { useState, useRef, useCallback, useMemo } from 'react';
import { View, StyleSheet, Text, Pressable } from 'react-native';
import { BottomSheet } from 'heroui-native/bottom-sheet';
import { Button } from 'heroui-native/button';
import { Chip } from 'heroui-native/chip';
import { Spinner } from 'heroui-native/spinner';
import { useThemeColor } from '@/hooks/useThemeColor';
import { CheckCircle, XCircle, Gift, Star, Lightning, Clover } from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';
import { QRScanner } from './QRScanner';
import { NFCReader } from './NFCReader';
import { collectStampFromQR, StampResult } from '../hooks/useStampCollection';
import { mapScanError, type ScanErrorInfo } from '../lib/scan-errors';
import { useScan } from '../lib/scan-context';

interface ScanBottomSheetProps {
  isOpen: boolean;
  onOpenChange: (value: boolean) => void;
}

type ScanState = 'idle' | 'collecting' | 'success' | 'error';

export function ScanBottomSheet({ isOpen, onOpenChange }: ScanBottomSheetProps) {
  const [activeTab, setActiveTab] = useState('qr');
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [result, setResult] = useState<StampResult | null>(null);
  const [errorInfo, setErrorInfo] = useState<ScanErrorInfo | null>(null);
  const [scannerSessionKey, setScannerSessionKey] = useState(0);
  const busyRef = useRef(false);
  const { t } = useTranslation();
  const { notifyCollected } = useScan();

  const successColor = useThemeColor('success');
  const dangerColor = useThemeColor('danger');
  const accentColor = useThemeColor('accent');

  const snapPoints = useMemo(() => ['70%', '90%'], []);

  const resetScanFlow = useCallback(() => {
    setActiveTab('qr');
    setScanState('idle');
    setResult(null);
    setErrorInfo(null);
    setScannerSessionKey((current) => current + 1);
    busyRef.current = false;
  }, []);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        resetScanFlow();
      }

      onOpenChange(open);
    },
    [onOpenChange, resetScanFlow],
  );

  const handleScan = useCallback(
    async (data: string) => {
      if (!isOpen || activeTab !== 'qr' || scanState !== 'idle' || busyRef.current) {
        return;
      }

      busyRef.current = true;
      setScanState('collecting');

      try {
        const stampResult = await collectStampFromQR(data);
        setResult(stampResult);
        setScanState('success');
        notifyCollected();
      } catch (err) {
        setErrorInfo(await mapScanError(err));
        setScanState('error');
      }
    },
    [activeTab, isOpen, notifyCollected, scanState],
  );

  const handleTryAgain = useCallback(() => {
    setScanState('idle');
    setErrorInfo(null);
    setResult(null);
    setScannerSessionKey((current) => current + 1);
    busyRef.current = false;
  }, []);

  const handleDone = useCallback(() => {
    handleOpenChange(false);
  }, [handleOpenChange]);

  return (
    <BottomSheet isOpen={isOpen} onOpenChange={handleOpenChange}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content snapPoints={snapPoints} enablePanDownToClose>
          <View className="px-4 pb-6 flex-1">
            <BottomSheet.Title className="text-center mb-4 text-lg font-semibold">
              {t('scan.title')}
            </BottomSheet.Title>

            {/* Custom Tabs */}
            <View className="flex-row bg-surface rounded-lg p-1 mb-4 self-center">
              <Pressable
                onPress={() => setActiveTab('qr')}
                className={`px-4 py-2 rounded-md ${activeTab === 'qr' ? 'bg-accent' : ''}`}
              >
                <Text
                  className={
                    activeTab === 'qr'
                      ? 'text-sm font-semibold text-accent-foreground'
                      : 'text-sm text-muted'
                  }
                >
                  {t('scan.qr_tab')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setActiveTab('nfc')}
                className={`px-4 py-2 rounded-md ${activeTab === 'nfc' ? 'bg-accent' : ''}`}
              >
                <Text
                  className={
                    activeTab === 'nfc'
                      ? 'text-sm font-semibold text-accent-foreground'
                      : 'text-sm text-muted'
                  }
                >
                  NFC
                </Text>
              </Pressable>
            </View>

            {/* QR Tab Content */}
            {activeTab === 'qr' && (
              <>
                {isOpen && scanState === 'idle' && (
                  <View style={styles.qrContainer}>
                    <QRScanner
                      key={scannerSessionKey}
                      enabled={isOpen && activeTab === 'qr' && scanState === 'idle'}
                      onScan={handleScan}
                    />
                  </View>
                )}

                {scanState === 'collecting' && (
                  <View style={styles.stateContainer}>
                    <Spinner size="lg" />
                    <Text className="text-base text-muted mt-4">{t('scan.collecting')}</Text>
                  </View>
                )}

                {scanState === 'success' && result && (
                  <View style={styles.stateContainer}>
                    <CheckCircle size={64} color={successColor} weight="fill" />
                    <Text className="text-2xl font-bold text-success mt-4">
                      {(result.effectiveValue ?? 1) > 1
                        ? t('scan.stamps_collected_count', {
                            count: result.effectiveValue ?? 1,
                          })
                        : t('scan.success')}
                    </Text>
                    {result.reward && (
                      <Text className="text-lg font-medium text-foreground mt-1">
                        {result.reward}
                      </Text>
                    )}
                    {result.stampTarget && (
                      <Text className="text-base text-muted mt-1">
                        {result.stampsCollected}/{result.stampTarget} {t('scan.stamps')}
                      </Text>
                    )}
                    {result.appliedModifiers && result.appliedModifiers.length > 0 && (
                      <View className="flex-row flex-wrap gap-2 mt-2 justify-center">
                        {result.appliedModifiers.includes('first_visit_double') && (
                          <Chip color="accent">
                            <Star size={14} color={accentColor} weight="fill" />
                            <Chip.Label>{t('scan.modifier_first_visit')}</Chip.Label>
                          </Chip>
                        )}
                        {result.appliedModifiers.includes('streak_bonus') && (
                          <Chip color="accent">
                            <Lightning size={14} color={accentColor} weight="fill" />
                            <Chip.Label>{t('scan.modifier_streak')}</Chip.Label>
                          </Chip>
                        )}
                        {result.appliedModifiers.includes('lucky_double') && (
                          <Chip color="accent">
                            <Clover size={14} color={accentColor} weight="fill" />
                            <Chip.Label>{t('scan.modifier_lucky')}</Chip.Label>
                          </Chip>
                        )}
                      </View>
                    )}
                    {result.rewardGranted && (
                      <Chip color="accent" className="mt-3">
                        <Gift size={16} color={accentColor} />
                        <Chip.Label>{t('scan.reward_earned')}</Chip.Label>
                      </Chip>
                    )}
                    <Button onPress={handleDone} className="mt-6 w-full">
                      <Button.Label>{t('common.done')}</Button.Label>
                    </Button>
                  </View>
                )}

                {scanState === 'error' && errorInfo && (
                  <View style={styles.stateContainer}>
                    <XCircle size={64} color={dangerColor} weight="fill" />
                    <Text className="text-2xl font-bold text-danger mt-4">{t('scan.failed')}</Text>
                    <Text className="text-base text-muted mt-2 text-center">
                      {t(errorInfo.key)}
                    </Text>
                    {errorInfo.retriable ? (
                      <Button onPress={handleTryAgain} className="mt-6 w-full">
                        <Button.Label>{t('scan.try_again')}</Button.Label>
                      </Button>
                    ) : (
                      <Button onPress={handleDone} className="mt-6 w-full">
                        <Button.Label>{t('common.close')}</Button.Label>
                      </Button>
                    )}
                  </View>
                )}
              </>
            )}

            {/* NFC Tab Content */}
            {activeTab === 'nfc' && <NFCReader onCollected={notifyCollected} />}
          </View>
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  qrContainer: {
    height: 300,
    borderRadius: 16,
    overflow: 'hidden',
  },
  stateContainer: {
    height: 300,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
