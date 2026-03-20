import React from 'react';
import { View, StyleSheet } from 'react-native';

export interface StampGridProps {
  current: number;
  target: number;
}

export function StampGrid({ current, target }: StampGridProps) {
  const slots = Array.from({ length: target }, (_, i) => i < current);

  return (
    <View style={styles.grid}>
      {slots.map((filled, index) => (
        <View
          key={index}
          style={[styles.slot, filled ? styles.filled : styles.empty]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  slot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
  },
  filled: {
    backgroundColor: '#4CAF50',
    borderColor: '#388E3C',
  },
  empty: {
    backgroundColor: '#f5f5f5',
    borderColor: '#ddd',
  },
});
