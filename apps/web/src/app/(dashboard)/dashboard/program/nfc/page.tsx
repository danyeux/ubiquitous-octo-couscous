import { getServerT } from '@/lib/i18n-server';
import { SurfaceBadge, SurfaceCard } from '@/components/server-ui';

export default async function NfcManagementPage() {
  const t = await getServerT('program');
  const commonT = await getServerT('dashboard');

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('nfcManagementTitle')}</h1>
      <div className="mb-6 flex items-center gap-3">
        <p className="text-muted">{t('nfcManagementDesc')}</p>
        <SurfaceBadge>{commonT('preview')}</SurfaceBadge>
      </div>

      <div className="space-y-4">
        <SurfaceCard className="p-4">
          <h2 className="text-lg font-semibold">{t('registeredTags')}</h2>
          <p className="mt-2 text-sm text-muted">{t('noRegisteredTags')}</p>
        </SurfaceCard>

        <SurfaceCard className="p-6">
          <h2 className="text-lg font-semibold">{t('nfcComingSoonTitle')}</h2>
          <p className="mt-1 text-sm text-muted">{t('nfcComingSoonDesc')}</p>
        </SurfaceCard>
      </div>
    </div>
  );
}
