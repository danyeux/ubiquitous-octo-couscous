import Link from 'next/link';
import { requireAuth } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase/server';
import { SurfaceCard } from '@/components/server-ui';
import { QrDisplay } from '../../../overview/program/qr/qr-display';

export default async function QrConfigurationPage() {
  const user = await requireAuth();
  const business = user.business;
  const supabase = await createServerClient();

  if (!business) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">QR Codes</h1>
        <SurfaceCard className="p-6">
          <h2 className="text-lg font-semibold">Create a business first</h2>
          <p className="mt-1 text-sm text-muted">
            QR collection is available after your business and first active loyalty program are set up.
          </p>
          <Link href="/dashboard/program" className="mt-4 inline-block text-sm font-medium text-accent">
            Open Programs
          </Link>
        </SurfaceCard>
      </div>
    );
  }

  const { data: programs } = await supabase
    .from('loyalty_programs')
    .select('id, reward, program_type, stamp_target, collection_methods, is_active')
    .eq('business_id', business.id)
    .contains('collection_methods', ['qr'])
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (!programs || programs.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">QR Codes</h1>
        <SurfaceCard className="space-y-4 p-6">
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold">No active QR programs</h2>
            <p className="text-sm text-muted">
              Enable QR collection on at least one active program to generate rotating codes.
            </p>
          </div>
          <Link href="/dashboard/program" className="button button--primary button--sm">
            Go to Programs
          </Link>
        </SurfaceCard>
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">QR Codes</h1>
      <p className="mb-6 text-muted">
        Display these QR codes at your location. They rotate automatically - each code is single-use and cryptographically signed.
      </p>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {programs.map((program) => (
          <QrDisplay
            key={program.id}
            programId={program.id}
            programName={program.reward}
            businessId={business.id}
            businessName={business.name}
            stampTarget={program.stamp_target ?? 10}
          />
        ))}
      </div>
    </div>
  );
}
