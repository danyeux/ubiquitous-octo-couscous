'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, Button, Badge } from '@heroui/react';

type BusinessData = {
  id: string;
  name: string;
  slug: string;
  description: string;
  subscription_tier: string;
  country_code: string;
  currency_code: string;
  created_at: string;
  owner_email: string;
};

type Program = {
  id: string;
  name: string;
  program_type: string;
  is_active: boolean;
  collection_methods: string[];
  stamp_target: number | null;
};

const TIERS = ['free', 'starter', 'pro'] as const;

export function BusinessEditForm({
  business,
  programs,
}: {
  business: BusinessData;
  programs: Program[];
}) {
  const router = useRouter();
  const [name, setName] = useState(business.name);
  const [slug, setSlug] = useState(business.slug);
  const [description, setDescription] = useState(business.description);
  const [tier, setTier] = useState(business.subscription_tier);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    try {
      const response = await fetch(`/api/admin/businesses/${business.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          slug,
          description,
          subscription_tier: tier,
        }),
      });

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setMessage(`Error: ${payload?.error ?? 'Unable to update business.'}`);
      } else {
        setMessage('Business updated.');
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const inputClass = 'h-10 rounded-md border border-border bg-transparent px-3 text-sm w-full';

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <Card.Header>
          <Card.Title>Business Details</Card.Title>
          <Card.Description>
            Owner: {business.owner_email} · Created:{' '}
            {new Date(business.created_at).toLocaleDateString()}
          </Card.Description>
        </Card.Header>
        <Card.Content>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Slug</span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Business description"
                className={inputClass}
              />
            </label>

            <div>
              <p className="text-sm font-medium mb-2">Subscription Tier</p>
              <div className="flex gap-2">
                {TIERS.map((t) => (
                  <Button
                    key={t}
                    variant={tier === t ? 'primary' : 'ghost'}
                    size="sm"
                    onPress={() => setTier(t)}
                  >
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Button>
                ))}
              </div>
            </div>

            {message && (
              <p
                className={`text-sm ${
                  message.startsWith('Error') ? 'text-danger' : 'text-success'
                }`}
              >
                {message}
              </p>
            )}

            <div className="flex gap-3">
              <Button type="submit" isPending={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
              <Button variant="ghost" onPress={() => router.push('/admin/businesses')}>
                Back
              </Button>
            </div>
          </form>
        </Card.Content>
      </Card>

      <Card>
        <Card.Header>
          <Card.Title>Programs ({programs.length})</Card.Title>
        </Card.Header>
        <Card.Content>
          {programs.length === 0 ? (
            <p className="text-sm text-muted">No programs created.</p>
          ) : (
            <div className="space-y-3">
              {programs.map((prog) => (
                <div
                  key={prog.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-separator"
                >
                  <div>
                    <p className="font-medium text-sm">{prog.name}</p>
                    <div className="flex gap-1.5 mt-1">
                      <Badge color={prog.is_active ? 'success' : 'default'}>
                        {prog.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                      <Badge color="accent">{prog.program_type}</Badge>
                      {prog.stamp_target && (
                        <Badge color="default">{prog.stamp_target} stamps</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {prog.collection_methods.map((m) => (
                      <Badge key={m} color="default">
                        {m}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card.Content>
      </Card>
    </div>
  );
}
