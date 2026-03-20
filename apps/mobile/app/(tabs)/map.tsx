import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocation } from '../../hooks/useLocation';
import { BusinessMapMarker } from '../../components/BusinessMapMarker';

export default function MapScreen() {
  const { location, businesses, loading, error, requestPermission } =
    useLocation();

  useEffect(() => {
    requestPermission();
  }, []);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>Finding nearby businesses...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Location Access Required</Text>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.mapPlaceholder}>
        <Text style={styles.mapPlaceholderText}>
          Map View
        </Text>
        <Text style={styles.mapSubtext}>
          {location
            ? `Location: ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`
            : 'Awaiting location...'}
        </Text>
        {businesses.map((business) => (
          <BusinessMapMarker
            key={business.id}
            id={business.id}
            name={business.name}
            latitude={business.latitude}
            longitude={business.longitude}
            category={business.category}
          />
        ))}
      </View>

      <View style={styles.bottomSheet}>
        <Text style={styles.nearbyTitle}>
          Nearby Businesses ({businesses.length})
        </Text>
        {businesses.length === 0 && (
          <Text style={styles.emptyText}>
            No participating businesses found nearby.
          </Text>
        )}
        {businesses.map((business) => (
          <View key={business.id} style={styles.businessItem}>
            <Text style={styles.businessName}>{business.name}</Text>
            <Text style={styles.businessCategory}>{business.category}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    color: '#6b7280',
    fontSize: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  mapPlaceholder: {
    flex: 1,
    backgroundColor: '#e5e7eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapPlaceholderText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#9ca3af',
  },
  mapSubtext: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 8,
  },
  bottomSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: 250,
  },
  nearbyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  emptyText: {
    color: '#6b7280',
    fontSize: 14,
  },
  businessItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  businessName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  businessCategory: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
});
