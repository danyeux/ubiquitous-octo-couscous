'use client';

import { useState } from 'react';
import { Alert, Button, Card } from '@heroui/react';
import type { NormalizedPlace } from '@/lib/places/types';
import { PlaceholderAvatar } from './PlaceholderAvatar';

export interface SelectedPlaceCardProps {
  place: NormalizedPlace;
  citySupportedLabel: (cityName: string) => string;
  cityNotSupportedLabel: string;
  countryNotSupportedLabel: string;
  attributionLabel: string;
  changeLabel: string;
  onChange: () => void;
}

export function SelectedPlaceCard({
  place,
  citySupportedLabel,
  cityNotSupportedLabel,
  countryNotSupportedLabel,
  attributionLabel,
  changeLabel,
  onChange,
}: SelectedPlaceCardProps) {
  const [photoErrored, setPhotoErrored] = useState(false);
  const supported = place.city_status === 'supported' && place.city_id != null && place.city_name != null;
  const unsupportedLabel = place.city_status === 'country_unsupported'
    ? countryNotSupportedLabel
    : cityNotSupportedLabel;

  const photoUrl = place.photo_resource_name && !photoErrored
    ? `/api/places/photo?place_id=${encodeURIComponent(place.place_id)}`
      + `&photo_resource=${encodeURIComponent(place.photo_resource_name)}`
      + `&size=256`
    : null;

  return (
    <Card>
      <Card.Content className="flex flex-col gap-4 p-6">
        <div className="flex items-start gap-4">
          {photoUrl ? (
            // We deliberately use a plain <img> rather than next/image: the
            // photo URL is dynamic, served by /api/places/photo, and the
            // remotePatterns plumbing isn't needed when bytes flow through us.
            <img
              src={photoUrl}
              alt=""
              width={64}
              height={64}
              className="size-16 rounded-lg object-cover"
              onError={() => setPhotoErrored(true)}
            />
          ) : (
            <PlaceholderAvatar seed={place.place_id} name={place.display_name} size={64} />
          )}
          <div className="flex-1">
            <h3 className="text-base font-semibold">{place.display_name}</h3>
            <p className="text-sm text-muted">{place.formatted_address}</p>
          </div>
        </div>

        {supported ? (
          <Alert status="success">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description>{citySupportedLabel(place.city_name!)}</Alert.Description>
            </Alert.Content>
          </Alert>
        ) : (
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description>{unsupportedLabel}</Alert.Description>
            </Alert.Content>
          </Alert>
        )}

        <div className="flex items-center justify-between">
          <span className="text-xs text-muted">{attributionLabel}</span>
          <Button variant="ghost" size="sm" onPress={onChange}>
            {changeLabel}
          </Button>
        </div>
      </Card.Content>
    </Card>
  );
}
