'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { getSupportedTimeZones, updateBusinessSchema } from '@bonuscard/shared';
import { createClient } from '@/lib/supabase/client';

type ProfileData = {
  id: string;
  email: string;
  fullName: string;
};

type TimezoneSetting = {
  businessId: string;
  timezone: string;
};

const TIMEZONE_OPTIONS = getSupportedTimeZones();

export function ProfileForm({
  profile,
  timezoneSetting,
}: {
  profile: ProfileData;
  timezoneSetting: TimezoneSetting | null;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(profile.fullName);
  const [timezone, setTimezone] = useState(timezoneSetting?.timezone ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    let nextTimezone: string | null = null;
    if (timezoneSetting) {
      const parsedTimezone = updateBusinessSchema.safeParse({ timezone });

      if (!parsedTimezone.success) {
        setSaving(false);
        setMessage({
          type: 'danger',
          text: parsedTimezone.error.issues.map((issue) => issue.message).join(', '),
        });
        return;
      }

      if (!parsedTimezone.data.timezone) {
        setSaving(false);
        setMessage({ type: 'danger', text: 'Unsupported timezone.' });
        return;
      }

      nextTimezone = parsedTimezone.data.timezone;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName || null })
      .eq('id', profile.id);

    if (!error && timezoneSetting && nextTimezone) {
      const { error: timezoneError } = await supabase
        .from('businesses')
        .update({ timezone: nextTimezone })
        .eq('id', timezoneSetting.businessId);

      if (timezoneError) {
        setSaving(false);
        setMessage({ type: 'danger', text: timezoneError.message });
        return;
      }
    }

    setSaving(false);
    if (error) {
      setMessage({ type: 'danger', text: error.message });
    } else {
      setMessage({ type: 'success', text: 'Profile saved.' });
      router.refresh();
    }
  }

  return (
    <Widget>
      <Widget.Header>
        <Widget.Title>Your Profile</Widget.Title>
      </Widget.Header>
      <Widget.Content>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <TextField isReadOnly name="email" type="email" value={profile.email}>
            <Label>Email</Label>
            <Input className="text-muted" />
          </TextField>

          <TextField name="full-name" value={fullName} onChange={setFullName}>
            <Label>Full Name</Label>
            <Input placeholder="Your name" />
          </TextField>

          {timezoneSetting ? (
            <Select
              selectedKey={timezone}
              onSelectionChange={(key) => {
                if (key != null) setTimezone(String(key));
              }}
              placeholder="Select timezone"
              fullWidth
            >
              <Label>Timezone</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {TIMEZONE_OPTIONS.map((timeZoneOption: string) => (
                    <ListBox.Item key={timeZoneOption} id={timeZoneOption} textValue={timeZoneOption}>
                      {timeZoneOption}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          ) : null}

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

          <Button type="submit" isDisabled={saving} isPending={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </Button>
        </form>
      </Widget.Content>
    </Widget>
  );
}
