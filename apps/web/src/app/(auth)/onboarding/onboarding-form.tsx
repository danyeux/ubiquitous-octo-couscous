'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Card } from '@heroui/react';
import { useT } from '@/lib/i18n';
import {
  BusinessIdentityFields,
  PlaceAutocomplete,
  SelectedPlaceCard,
} from '@/components/place-picker';
import { createPlacesSessionToken } from '@/lib/places/session-token';
import type { NormalizedPlace, NormalizedSuggestion } from '@/lib/places/types';

interface DetailsResponse {
  place?: NormalizedPlace;
  code?: string;
  i18nKey?: string;
}

interface CompleteResponse {
  business_id?: string;
  code?: string;
  i18nKey?: string;
}

export function OnboardingForm({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const { t } = useT();

  // One session token per onboarding attempt; reused across autocomplete +
  // details + complete to land Google's session-token billing optimization.
  const [sessionToken, setSessionToken] = useState(createPlacesSessionToken);
  const [selected, setSelected] = useState<NormalizedPlace | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleAutocompleteSelect = useCallback(async (suggestion: NormalizedSuggestion) => {
    setErrorKey(null);
    try {
      const res = await fetch('/api/places/details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ place_id: suggestion.place_id, session_token: sessionToken }),
      });
      const data = (await res.json()) as DetailsResponse;
      if (!res.ok || !data.place) {
        setErrorKey(data.i18nKey ?? 'onboarding.places.errors.internal');
        return;
      }
      setSelected(data.place);
      setBusinessName(data.place.display_name);
    } catch {
      setErrorKey('onboarding.places.errors.upstreamUnavailable');
    }
  }, [sessionToken]);

  const handleChangePlace = useCallback(() => {
    setSelected(null);
    setBusinessName('');
    setErrorKey(null);
    // New picking attempt → new session token (Google bills per-token).
    setSessionToken(createPlacesSessionToken());
  }, []);

  const handleContinue = useCallback(async () => {
    if (!selected || !businessName.trim()) return;
    setSubmitting(true);
    setErrorKey(null);
    try {
      const res = await fetch('/api/onboarding/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          place_id: selected.place_id,
          session_token: sessionToken,
          business_name_override: businessName.trim(),
        }),
      });
      const data = (await res.json()) as CompleteResponse;
      if (!res.ok || !data.business_id) {
        setErrorKey(data.i18nKey ?? 'onboarding.places.errors.internal');
        setSubmitting(false);
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setErrorKey('onboarding.places.errors.upstreamUnavailable');
      setSubmitting(false);
    }
  }, [selected, businessName, sessionToken, router]);

  const continueDisabled = useMemo(() => {
    return !selected
      || selected.city_status !== 'supported'
      || selected.city_id == null
      || businessName.trim().length === 0
      || submitting;
  }, [selected, businessName, submitting]);

  return (
    <Card className="w-full max-w-md">
      <Card.Content className="flex flex-col gap-5 p-6">
        <div>
          <h2 className="text-lg font-semibold">{t('onboarding.places.title')}</h2>
          <p className="mt-1 text-sm text-muted">
            {t('onboarding.places.subtitle')}
          </p>
        </div>

        <Alert status="default">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>
              {t('onboarding.signedInAs', { email: userEmail })}
            </Alert.Description>
          </Alert.Content>
        </Alert>

        {/* The "I don't run a business" sign-out CTA is intentionally above the
          place picker — mobile-only customers who land here by accident need
          a clear way out, not buried in a <details> collapse. */}
        <form action="/logout" method="POST" className="-mt-1">
          <button
            type="submit"
            className="text-sm text-accent hover:underline"
          >
            {t('onboarding.places.notABusinessSignOut')}
          </button>
        </form>

        {errorKey ? (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description>{t(errorKey)}</Alert.Description>
            </Alert.Content>
          </Alert>
        ) : null}

        {selected ? (
          <>
            <SelectedPlaceCard
              place={selected}
              citySupportedLabel={(c) => t('onboarding.places.citySupported', { city: c })}
              cityNotSupportedLabel={t('onboarding.places.cityNotSupported')}
              countryNotSupportedLabel={t('onboarding.places.countryNotSupported')}
              attributionLabel={t('onboarding.places.poweredByGoogle')}
              changeLabel={t('onboarding.places.chooseAnother')}
              onChange={handleChangePlace}
            />
            <BusinessIdentityFields
              nameLabel={t('onboarding.places.businessNameLabel')}
              namePlaceholder={t('onboarding.places.businessNamePlaceholder')}
              name={businessName}
              onNameChange={setBusinessName}
              continueLabel={t('onboarding.places.continue')}
              continuePendingLabel={t('onboarding.places.continuePending')}
              onContinue={handleContinue}
              disabled={continueDisabled}
              pending={submitting}
            />
          </>
        ) : (
          <PlaceAutocomplete
            label={t('onboarding.places.searchLabel')}
            placeholder={t('onboarding.places.searchPlaceholder')}
            emptyHint={t('onboarding.places.searchHint')}
            noResultsHint={t('onboarding.places.noResults')}
            onSelect={handleAutocompleteSelect}
            onError={(key) => setErrorKey(key)}
            sessionToken={sessionToken}
          />
        )}
      </Card.Content>
    </Card>
  );
}
