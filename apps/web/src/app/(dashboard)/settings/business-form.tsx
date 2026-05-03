'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Input, Label, Separator, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { createClient } from '@/lib/supabase/client';
import { updateBusinessSchema } from '@bonuscard/shared';
import { LogoUploadField } from './logo-upload-field';

type BusinessData = {
  id: string;
  name: string;
  description: string;
  logoUrl: string | null;
};

export function BusinessForm({ business }: { business: BusinessData }) {
  const router = useRouter();
  const [name, setName] = useState(business.name);
  const [description, setDescription] = useState(business.description);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);
  const trimmedName = name.trim();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const parsed = updateBusinessSchema.safeParse({
      name: trimmedName,
      description: description.trim() || undefined,
    });

    if (!parsed.success) {
      setSaving(false);
      setMessage({
        type: 'danger',
        text: parsed.error.issues.map((i: { message: string }) => i.message).join(', '),
      });
      return;
    }

    if (!parsed.data.name) {
      setSaving(false);
      setMessage({ type: 'danger', text: 'Business name is required.' });
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from('businesses')
      .update({
        name: parsed.data.name,
        description: parsed.data.description ?? null,
      })
      .eq('id', business.id);

    setSaving(false);
    if (error) {
      setMessage({ type: 'danger', text: error.message });
    } else {
      setMessage({ type: 'success', text: 'Business profile saved.' });
      router.refresh();
    }
  }

  return (
    <Widget>
      <Widget.Header>
        <Widget.Title>Business Profile</Widget.Title>
      </Widget.Header>
      <Widget.Content>
        <div className="flex flex-col gap-6">
          <LogoUploadField
            businessId={business.id}
            businessName={business.name}
            initialLogoUrl={business.logoUrl}
          />
          <Separator />
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <TextField isRequired name="business-name" value={name} onChange={setName}>
              <Label>Business name</Label>
              <Input maxLength={100} placeholder="My Coffee Shop" />
            </TextField>

            <TextField name="business-description" value={description} onChange={setDescription}>
              <Label>Description</Label>
              <TextArea maxLength={500} placeholder="Short description for customers" rows={4} />
            </TextField>

            {message?.type === 'danger' ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Description>{message.text}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}
            {message?.type === 'success' ? (
              <p className="text-sm text-success" role="status" aria-live="polite">
                {message.text}
              </p>
            ) : null}

            <Button type="submit" isDisabled={saving || trimmedName.length < 2} isPending={saving}>
              {saving ? 'Saving...' : 'Save Business'}
            </Button>
          </form>
        </div>
      </Widget.Content>
    </Widget>
  );
}
