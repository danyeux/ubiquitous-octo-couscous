import Link from 'next/link';
import { ArrowLeft } from '@phosphor-icons/react/dist/ssr';
import { requireAuth } from '@/lib/auth';
import { getServerT } from '@/lib/i18n-server';
import { createServerClient } from '@/lib/supabase/server';
import { CreateProgramForm } from '../../overview/program/create-form';
import { EditProgramForm } from '../../overview/program/edit-form';

export default async function ProgramPage() {
  const user = await requireAuth();
  const supabase = await createServerClient();
  const t = await getServerT('overview');
  const tProgram = await getServerT('program');

  if (!user.business) {
    return (
      <div>
        <Link
          href="/dashboard"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft size={16} />
          {t('backToOverview')}
        </Link>
        <p className="text-muted">{t('createProgramDesc')}</p>
      </div>
    );
  }

  const { data: program } = await supabase
    .from('loyalty_programs')
    .select(
      'id, reward, program_type, stamp_target, collection_methods, is_active, modifiers, card_theme',
    )
    .eq('business_id', user.business.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <div>
      <Link
        href="/dashboard"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} />
        {t('backToOverview')}
      </Link>

      <h1 className="mb-6 text-2xl font-bold">
        {program ? tProgram('editTitle') : tProgram('createProgram')}
      </h1>

      {program ? (
        <EditProgramForm
          program={program}
          businessName={user.business.name}
          businessLogo={user.business.logo_url}
        />
      ) : (
        <CreateProgramForm
          businessId={user.business.id}
          businessName={user.business.name}
          businessLogo={user.business.logo_url}
        />
      )}
    </div>
  );
}
