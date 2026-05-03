'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Alert } from '@heroui/react';
import { createClient } from '@/lib/supabase/client';
import { useT } from '@/lib/i18n';

export function DeleteProgramConfirm({
  programId,
  programName,
  onCancel,
}: {
  programId: string;
  programName: string;
  onCancel: () => void;
}) {
  const router = useRouter();
  const { t } = useT('program');
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [customerCount, setCustomerCount] = useState<number | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from('customer_cards')
      .select('id', { count: 'exact', head: true })
      .eq('program_id', programId)
      .then(({ count }) => setCustomerCount(count ?? 0));
  }, [programId]);

  async function handleDelete() {
    setError('');
    setLoading(true);

    const supabase = createClient();
    const { error: deleteError } = await supabase
      .from('loyalty_programs')
      .delete()
      .eq('id', programId);

    if (deleteError) {
      setError(deleteError.message);
      setLoading(false);
      return;
    }

    setLoading(false);
    router.refresh();
  }

  const isConfirmed = confirmText === programName;

  return (
    <div className="mt-3 border border-danger/30 bg-danger/10 rounded-lg p-4">
      <p className="text-sm text-muted mb-3">{t('deleteWarning', { name: programName })}</p>
      {customerCount !== null && customerCount > 0 && (
        <p className="text-sm text-danger font-medium mb-3">
          {t('deleteCustomerCount', { count: String(customerCount) })}
        </p>
      )}
      {error && (
        <Alert status="danger" className="mb-3">
          {error}
        </Alert>
      )}
      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">{t('typeName')}</label>
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder={programName}
          autoComplete="off"
          className="h-10 rounded-md border border-border bg-transparent px-3 text-sm"
        />
      </div>
      <div className="flex gap-2 justify-end mt-3">
        <Button variant="ghost" size="sm" onPress={onCancel}>
          Cancel
        </Button>
        <Button
          variant="danger"
          size="sm"
          isDisabled={!isConfirmed}
          onPress={handleDelete}
          isPending={loading}
        >
          {loading ? 'Deleting...' : t('confirmDelete')}
        </Button>
      </div>
    </div>
  );
}
