import { requireAuth } from '@/lib/auth';
import { getServerT } from '@/lib/i18n-server';
import { SurfaceBadge, SurfaceCard } from '@/components/server-ui';

export default async function BillingPage() {
  const user = await requireAuth();
  const t = await getServerT('billing');
  const commonT = await getServerT('dashboard');
  const tier = user.business?.subscription_tier ?? 'free';

  const tierFeatures: Record<string, string[]> = {
    free: [
      t('featureLoyaltyProgram'),
      t('featureOneCollectionMethod'),
      t('featureOneNfcTag'),
      t('featureFiftyCustomers'),
      t('featureStampsOnly'),
    ],
    starter: [
      t('featureLoyaltyProgram'),
      t('featureTwoCollectionMethods'),
      t('featureOneNfcTag'),
      t('featureFiveHundredCustomers'),
      t('featureStampsPoints'),
      t('featureThousandApiCalls'),
    ],
    pro: [
      t('featureFivePrograms'),
      t('featureAllCollectionMethods'),
      t('featureFiveNfcTags'),
      t('featureUnlimitedCustomers'),
      t('featureWebhooks'),
      t('featureUnlimitedApiCalls'),
    ],
  };

  const features = tierFeatures[tier as keyof typeof tierFeatures] ?? tierFeatures.free ?? [];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('title')}</h1>

      <div className="space-y-6">
        <SurfaceCard className="p-0">
          <div className="px-6 pb-0 pt-6">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold">{t('currentPlan')}</h2>
              <SurfaceBadge color="accent">
                {tier.charAt(0).toUpperCase() + tier.slice(1)}
              </SurfaceBadge>
            </div>
          </div>
          <div className="p-6">
            <ul className="mb-6 space-y-1.5">
              {features.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm text-foreground/80">
                  <span className="text-success" aria-hidden="true">
                    •
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
            {tier !== 'pro' ? (
              <div className="rounded-lg border border-separator bg-surface px-4 py-3 text-sm text-foreground/80">
                {t('selfServePending')}
              </div>
            ) : null}
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-0">
          <div className="px-6 pb-0 pt-6">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold">{t('paymentMethod')}</h2>
              <SurfaceBadge>{commonT('preview')}</SurfaceBadge>
            </div>
          </div>
          <div className="p-6">
            <p className="text-sm text-muted">{t('paymentPending')}</p>
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-0">
          <div className="px-6 pb-0 pt-6">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold">{t('invoiceHistory')}</h2>
              <SurfaceBadge>{commonT('preview')}</SurfaceBadge>
            </div>
          </div>
          <div className="p-6">
            <p className="text-sm text-muted">{t('invoicePending')}</p>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
