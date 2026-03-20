import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export interface BusinessMapMarkerProps {
  name: string;
  programCount: number;
  isSelected?: boolean;
}

export function BusinessMapMarker({ name, programCount, isSelected }: BusinessMapMarkerProps) {
  return (
    <View style={[styles.marker, isSelected && styles.selected]}>
      <Text style={styles.name} numberOfLines={1}>{name}</Text>
      <Text style={styles.count}>{programCount} program{programCount !== 1 ? 's' : ''}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  marker: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 8,
    borderWidth: 2,
    borderColor: '#4CAF50',
    minWidth: 80,
    alignItems: 'center',
  },
  selected: { borderColor: '#1976D2', backgroundColor: '#E3F2FD' },
  name: { fontSize: 12, fontWeight: '600' },
  count: { fontSize: 10, color: '#666' },
});
