'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Avatar, Button } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import {
  PlaceAutocomplete,
  SelectedPlaceCard,
} from '@/components/place-picker';
import { useT } from '@/lib/i18n';
import { createPlacesSessionToken } from '@/lib/places/session-token';
import type { NormalizedPlace, NormalizedSuggestion } from '@/lib/places/types';

type AdminLocation = {
  id: string;
  business_id: string;
  city_id: string;
  city_name: string;
  name: string | null;
  status: 'draft' | 'published' | 'paused' | 'archived';
  address_line1: string;
  address_line2: string | null;
  region: string | null;
  postal_code: string | null;
  country_code: string;
  formatted_address: string;
  geocoding_status: string;
  latitude: number | null;
  longitude: number | null;
  google_place_id: string | null;
  google_place_resource_name: string | null;
  google_place_display_name: string | null;
  google_maps_uri: string | null;
  locality: string | null;
  postal_town: string | null;
  admin_area_level_2: string | null;
  photo_url: string | null;
  photo_cached_at: string | null;
  created_at: string;
  updated_at: string;
};

type DetailsResponse = {
  place?: NormalizedPlace;
  i18nKey?: string;
};

type AddLocationResponse = {
  location_id?: string;
  i18nKey?: string;
};

type Message = { type: 'success' | 'danger'; text: string };

function locationTitle(location: AdminLocation): string {
  return location.google_place_display_name
    ?? location.name
    ?? location.formatted_address;
}

function fallbackInitials(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'P';
}

function LocationPhoto({ location }: { location: AdminLocation }) {
  // Prefer the persisted Storage URL — zero Google calls, infinite browser cache.
  // Fall back to the legacy /api/places/photo proxy only for un-backfilled rows.
  let photoUrl: string | null = null;
  if (location.photo_url) {
    photoUrl = location.photo_url;
  } else if (location.google_place_id && location.google_place_resource_name) {
    photoUrl = `/api/places/photo?place_id=${encodeURIComponent(location.google_place_id)}`
      + `&photo_resource=${encodeURIComponent(location.google_place_resource_name)}`
      + `&size=96`;
  }

  return (
    <Avatar className="size-12 rounded-xl" variant="soft">
      {photoUrl ? <Avatar.Image alt="" className="rounded-xl object-cover" src={photoUrl} /> : null}
      <Avatar.Fallback className="rounded-xl text-xs">
        {fallbackInitials(locationTitle(location))}
      </Avatar.Fallback>
    </Avatar>
  );
}

export function LocationsSection({
  initialLocations,
}: {
  initialLocations: AdminLocation[];
}) {
  const router = useRouter();
  const { t } = useT();
  const [sessionToken, setSessionToken] = useState(createPlacesSessionToken);
  const [selectedPlace, setSelectedPlace] = useState<NormalizedPlace | null>(null);
  const [addingLocation, setAddingLocation] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const canAddSelectedPlace = selectedPlace?.city_status === 'supported' && selectedPlace.city_id != null;

  async function handleAutocompleteSelect(suggestion: NormalizedSuggestion) {
    setMessage(null);
    try {
      const res = await fetch('/api/places/details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ place_id: suggestion.place_id, session_token: sessionToken }),
      });
      const data = (await res.json()) as DetailsResponse;
      if (!res.ok || !data.place) {
        setMessage({ type: 'danger', text: t(data.i18nKey ?? 'onboarding.places.errors.internal') });
        return;
      }
      setSelectedPlace(data.place);
    } catch {
      setMessage({ type: 'danger', text: t('onboarding.places.errors.upstreamUnavailable') });
    }
  }

  function resetPlaceSelection() {
    setSelectedPlace(null);
    setSessionToken(createPlacesSessionToken());
    setMessage(null);
  }

  async function handleAddLocation() {
    if (!selectedPlace || !canAddSelectedPlace) return;
    setAddingLocation(true);
    setMessage(null);

    try {
      const res = await fetch('/api/business/locations/add-place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          place_id: selectedPlace.place_id,
          session_token: sessionToken,
        }),
      });
      const data = (await res.json()) as AddLocationResponse;
      if (!res.ok || !data.location_id) {
        setMessage({ type: 'danger', text: t(data.i18nKey ?? 'onboarding.places.errors.internal') });
        setAddingLocation(false);
        return;
      }

      setSelectedPlace(null);
      setSessionToken(createPlacesSessionToken());
      setMessage({ type: 'success', text: t('settings.locations.locationAdded') });
      router.refresh();
    } catch {
      setMessage({ type: 'danger', text: t('onboarding.places.errors.upstreamUnavailable') });
    } finally {
      setAddingLocation(false);
    }
  }

  return (
    <Widget>
      <Widget.Header>
        <Widget.Title>{t('settings.locations.title')}</Widget.Title>
      </Widget.Header>
      <Widget.Content className="space-y-5">
        {message ? (
          <Alert status={message.type === 'success' ? 'success' : 'danger'}>
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description>{message.text}</Alert.Description>
            </Alert.Content>
          </Alert>
        ) : null}

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">{t('settings.locations.savedPlacesTitle')}</h3>

          {initialLocations.length > 0 ? (
            <div className="space-y-3">
              {initialLocations.map((location) => (
                <div
                  key={location.id}
                  className="flex gap-3 rounded-2xl border border-border p-4"
                >
                  <LocationPhoto location={location} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">{locationTitle(location)}</p>
                    <p className="mt-1 text-sm text-muted">{location.formatted_address}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span>{location.city_name}</span>
                      {location.google_maps_uri ? (
                        <a
                          href={location.google_maps_uri}
                          target="_blank"
                          rel="noreferrer"
                          className="text-accent hover:underline"
                        >
                          {t('settings.locations.openInMaps')}
                        </a>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">
              {t('settings.locations.emptyPlaces')}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h3 className="text-sm font-semibold text-foreground">{t('settings.locations.addPlaceTitle')}</h3>

          {selectedPlace ? (
            <div className="space-y-4">
              <SelectedPlaceCard
                place={selectedPlace}
                citySupportedLabel={(city) => t('onboarding.places.citySupported', { city })}
                cityNotSupportedLabel={t('onboarding.places.cityNotSupported')}
                countryNotSupportedLabel={t('onboarding.places.countryNotSupported')}
                attributionLabel={t('onboarding.places.poweredByGoogle')}
                changeLabel={t('onboarding.places.chooseAnother')}
                onChange={resetPlaceSelection}
              />
              <Button
                onPress={handleAddLocation}
                isDisabled={!canAddSelectedPlace || addingLocation}
                isPending={addingLocation}
                className="w-full"
              >
                {addingLocation ? t('settings.locations.addingPlace') : t('settings.locations.addPlace')}
              </Button>
            </div>
          ) : (
            <PlaceAutocomplete
              label={t('settings.locations.searchLabel')}
              placeholder={t('settings.locations.searchPlaceholder')}
              emptyHint={t('onboarding.places.searchHint')}
              noResultsHint={t('onboarding.places.noResults')}
              onSelect={handleAutocompleteSelect}
              onError={(key) => setMessage({ type: 'danger', text: t(key) })}
              sessionToken={sessionToken}
            />
          )}
        </section>
      </Widget.Content>
    </Widget>
  );
}
