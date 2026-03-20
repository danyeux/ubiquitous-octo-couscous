import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { StampGrid } from './StampGrid';

export interface StampCardProps {
  businessName: string;
  programName: string;
  currentStamps: number;
  targetStamps: number;
  onPress?: () => void;
}

export function StampCard({ businessName, programName, currentStamps, targetStamps, onPress }: StampCardProps) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.header}>
        <Text style={styles.businessName}>{businessName}</Text>
        <Text style={styles.programName}>{programName}</Text>
      </View>
      <StampGrid current={currentStamps} target={targetStamps} />
      <Text style={styles.progress}>
        {currentStamps} / {targetStamps}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginVertical: 8,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  header: { marginBottom: 12 },
  businessName: { fontSize: 18, fontWeight: '700', color: '#1a1a1a' },
  programName: { fontSize: 14, color: '#666', marginTop: 2 },
  progress: { textAlign: 'center', marginTop: 8, fontSize: 14, color: '#888' },
});
