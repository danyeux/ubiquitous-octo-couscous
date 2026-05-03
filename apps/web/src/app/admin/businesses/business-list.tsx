'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Card, Button, Badge } from '@heroui/react';

type Business = {
  id: string;
  name: string;
  slug: string;
  subscription_tier: string;
  created_at: string;
  owner: { email: string; full_name: string | null } | null;
  program_count: number;
};

const TIER_BADGE_COLOR: Record<string, 'default' | 'accent' | 'success'> = {
  free: 'default',
  starter: 'accent',
  pro: 'success',
};

export function BusinessList({
  businesses,
  page,
  totalPages,
  totalCount,
  search,
}: {
  businesses: Business[];
  page: number;
  totalPages: number;
  totalCount: number;
  search: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(search);
  const [isPending, startTransition] = useTransition();

  function navigate(newPage: number, newSearch?: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', String(newPage));
    if (newSearch !== undefined) {
      if (newSearch) params.set('q', newSearch);
      else params.delete('q');
    }
    startTransition(() => {
      router.push(`/admin/businesses?${params.toString()}`);
    });
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate(1, query);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <form onSubmit={handleSearch} className="flex gap-2 flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search by name or slug..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 h-10 rounded-md border border-border bg-transparent px-3 text-sm"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-surface disabled:opacity-50"
          >
            Search
          </button>
        </form>
        <p className="text-sm text-muted">{totalCount} businesses</p>
      </div>

      <Card>
        <Card.Content className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-separator text-left">
                  <th className="px-4 py-3 font-medium text-muted">Business</th>
                  <th className="px-4 py-3 font-medium text-muted">Owner</th>
                  <th className="px-4 py-3 font-medium text-muted">Tier</th>
                  <th className="px-4 py-3 font-medium text-muted">Programs</th>
                  <th className="px-4 py-3 font-medium text-muted">Created</th>
                  <th className="px-4 py-3 font-medium text-muted"></th>
                </tr>
              </thead>
              <tbody>
                {businesses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted">
                      {search ? 'No businesses match your search.' : 'No businesses registered yet.'}
                    </td>
                  </tr>
                ) : (
                  businesses.map((biz) => (
                    <tr key={biz.id} className="border-b border-separator hover:bg-surface">
                      <td className="px-4 py-3">
                        <p className="font-medium">{biz.name}</p>
                        <p className="text-xs text-muted">{biz.slug}</p>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {biz.owner?.email ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={TIER_BADGE_COLOR[biz.subscription_tier] ?? 'default'}>
                          {biz.subscription_tier}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">{biz.program_count}</td>
                      <td className="px-4 py-3 text-muted">
                        {new Date(biz.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onPress={() => router.push(`/admin/businesses/${biz.id}`)}
                        >
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card.Content>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            isDisabled={page <= 1 || isPending}
            onPress={() => navigate(page - 1)}
          >
            Previous
          </Button>
          <p className="text-sm text-muted">
            Page {page} of {totalPages}
          </p>
          <Button
            variant="outline"
            size="sm"
            isDisabled={page >= totalPages || isPending}
            onPress={() => navigate(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
