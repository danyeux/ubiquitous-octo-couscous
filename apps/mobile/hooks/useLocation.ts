import { useState, useEffect } from 'react';

export interface Location {
  latitude: number;
  longitude: number;
}

export interface UseLocationResult {
  location: Location | null;
  isLoading: boolean;
  error: string | null;
  requestPermission: () => Promise<void>;
}

export function useLocation(): UseLocationResult {
  const [location, setLocation] = useState<Location | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const requestPermission = async () => {
    try {
      // TODO: Use expo-location to request permission and get location
      // const { status } = await Location.requestForegroundPermissionsAsync();
      // const loc = await Location.getCurrentPositionAsync({});
      // setLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      setIsLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Location permission denied');
      setIsLoading(false);
    }
  };

  useEffect(() => { requestPermission(); }, []);

  return { location, isLoading, error, requestPermission };
}
