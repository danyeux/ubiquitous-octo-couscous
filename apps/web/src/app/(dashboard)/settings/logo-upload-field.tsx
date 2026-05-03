'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button } from '@heroui/react';
import { Trash, UploadSimple } from '@phosphor-icons/react';
import { createClient } from '@/lib/supabase/client';
import { BusinessAvatar } from '@/components/business-avatar';
import { useT } from '@/lib/i18n';

const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_SIZE_BYTES = 1 * 1024 * 1024; // 1 MB

type Status =
  | { type: 'idle' }
  | { type: 'uploading' }
  | { type: 'removing' }
  | { type: 'error'; message: string };

/**
 * Logo subsection of the BusinessForm. Owns its own state + immediate save
 * (file uploads aren't a "stage and submit" gesture). Browser-side upload to
 * the `business-logos` bucket — the RLS policy in the same migration gates by
 * `(storage.foldername(name))[1]::uuid IN (SELECT id FROM businesses WHERE owner_id = auth.uid())`.
 */
export function LogoUploadField({
  businessId,
  businessName,
  initialLogoUrl,
}: {
  businessId: string;
  businessName: string;
  initialLogoUrl: string | null;
}) {
  const router = useRouter();
  const { t } = useT('settings');
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(initialLogoUrl);
  const [version, setVersion] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ type: 'idle' });

  const isBusy = status.type === 'uploading' || status.type === 'removing';

  function showError(message: string) {
    setStatus({ type: 'error', message });
  }

  async function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;

    if (!ALLOWED_MIME.includes(file.type)) {
      showError(t('business.logo.errorMime'));
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      showError(t('business.logo.errorSize'));
      return;
    }

    setStatus({ type: 'uploading' });
    const supabase = createClient();
    const path = `${businessId}/logo`;

    const { error: uploadError } = await supabase.storage
      .from('business-logos')
      .upload(path, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: '60',
      });
    if (uploadError) {
      showError(uploadError.message || t('business.logo.errorUpload'));
      return;
    }

    const { data: publicData } = supabase.storage.from('business-logos').getPublicUrl(path);
    const newPublicUrl = publicData?.publicUrl ?? null;
    if (!newPublicUrl) {
      // The bucket is public, so getPublicUrl effectively never fails — but if
      // it does, drop the upload so we don't leak an orphan file.
      await supabase.storage.from('business-logos').remove([path]);
      showError(t('business.logo.errorUpload'));
      return;
    }

    const { error: updateError } = await supabase
      .from('businesses')
      .update({ logo_url: newPublicUrl })
      .eq('id', businessId);
    if (updateError) {
      // Compensating action: drop the just-uploaded file so storage and the
      // row don't desync.
      await supabase.storage.from('business-logos').remove([path]);
      showError(updateError.message);
      return;
    }

    setLogoUrl(newPublicUrl);
    setVersion(String(Date.now()));
    setStatus({ type: 'idle' });
    router.refresh();
  }

  async function onRemove() {
    setStatus({ type: 'removing' });
    const supabase = createClient();

    // DB update first, Storage delete second. If the delete later fails we
    // leak a small orphan file (harmless, owner-RLS gates it, public read is
    // a no-op). Doing it in the other order would leave `logo_url` pointing
    // at a 404'd URL between the two ops.
    const { error: updateError } = await supabase
      .from('businesses')
      .update({ logo_url: null })
      .eq('id', businessId);
    if (updateError) {
      showError(updateError.message);
      return;
    }

    const { error: removeError } = await supabase.storage
      .from('business-logos')
      .remove([`${businessId}/logo`]);
    // "Object not found" is fine — the row is the source of truth and is
    // already cleared. Other errors leave an orphan but the UI is correct;
    // log + continue.
    if (removeError && !/Object not found/i.test(removeError.message)) {
      console.warn('[logo-upload] storage remove failed (orphan file left)', removeError);
    }

    setLogoUrl(null);
    setVersion(null);
    setStatus({ type: 'idle' });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium text-foreground">{t('business.logo.title')}</p>
        <p className="text-xs text-muted">{t('business.logo.description')}</p>
      </div>
      <div className="flex items-center gap-4">
        <BusinessAvatar
          business={{ id: businessId, name: businessName, logo_url: logoUrl }}
          size={80}
          version={version}
        />
        <div className="flex flex-col gap-2">
          <input
            ref={fileInput}
            type="file"
            accept={ALLOWED_MIME.join(',')}
            onChange={onFilePicked}
            className="sr-only"
            aria-label={t('business.logo.filePickerLabel')}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isPending={status.type === 'uploading'}
              isDisabled={isBusy}
              onPress={() => fileInput.current?.click()}
            >
              <UploadSimple aria-hidden size={16} />
              {logoUrl ? t('business.logo.replace') : t('business.logo.upload')}
            </Button>
            {logoUrl ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                isPending={status.type === 'removing'}
                isDisabled={isBusy}
                onPress={onRemove}
              >
                <Trash aria-hidden size={16} />
                {t('business.logo.remove')}
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-muted">{t('business.logo.constraints')}</p>
        </div>
      </div>
      {status.type === 'error' ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{status.message}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}
    </div>
  );
}
