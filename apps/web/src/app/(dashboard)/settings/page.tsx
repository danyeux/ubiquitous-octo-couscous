import { requireAuth } from '@/lib/auth';
import { getServerT } from '@/lib/i18n-server';
import { createServerClient } from '@/lib/supabase/server';
import { BusinessForm } from './business-form';
import { DeleteAccountSection } from './delete-account-section';
import { LocationsSection } from './locations-section';
import { ProfileForm } from './profile-form';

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

export default async function SettingsPage() {
  const user = await requireAuth();
  const t = await getServerT('settings');
  const supabase = await createServerClient();

  const locationsResult = user.business
    ? await supabase.rpc('get_business_locations_admin', {
        p_business_id: user.business.id,
      })
    : null;

  const locations = ((locationsResult?.data ?? []) as AdminLocation[]);

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('title')}</h1>
      <div className="space-y-6">
        {user.business ? (
          <BusinessForm
            business={{
              id: user.business.id,
              name: user.business.name,
              description: user.business.description ?? '',
              logoUrl: user.business.logo_url,
            }}
          />
        ) : null}
        {user.business ? (
          <LocationsSection initialLocations={locations} />
        ) : null}
        <ProfileForm
          profile={{
            id: user.id,
            email: user.email,
            fullName: user.full_name ?? '',
          }}
          timezoneSetting={user.business
            ? {
                businessId: user.business.id,
                timezone: user.business.timezone,
              }
            : null}
        />
        <DeleteAccountSection ownsBusiness={Boolean(user.business)} />
      </div>
    </div>
  );
}
