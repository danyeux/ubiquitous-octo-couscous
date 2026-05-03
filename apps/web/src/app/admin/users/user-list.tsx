'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Card, Button, Badge } from '@heroui/react';

type User = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  created_at: string;
};

const ROLES = ['all', 'user', 'admin'] as const;

const ROLE_BADGE_COLOR: Record<string, 'default' | 'success' | 'danger'> = {
  user: 'default',
  admin: 'danger',
};

const ROLE_LABELS: Record<string, string> = {
  all: 'All',
  user: 'User',
  admin: 'Admin',
};

export function UserList({
  users,
  page,
  totalPages,
  totalCount,
  search,
  currentRole,
}: {
  users: User[];
  page: number;
  totalPages: number;
  totalCount: number;
  search: string;
  currentRole: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(search);
  const [isPending, startTransition] = useTransition();

  function navigate(newPage: number, newSearch?: string, newRole?: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', String(newPage));
    if (newSearch !== undefined) {
      if (newSearch) params.set('q', newSearch);
      else params.delete('q');
    }
    if (newRole !== undefined) {
      if (newRole === 'all') params.delete('role');
      else params.set('role', newRole);
    }
    startTransition(() => {
      router.push(`/admin/users?${params.toString()}`);
    });
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate(1, query);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex gap-2">
          {ROLES.map((r) => (
            <Button
              key={r}
              variant={currentRole === r ? 'primary' : 'outline'}
              size="sm"
              onPress={() => navigate(1, undefined, r)}
              isDisabled={isPending}
            >
              {ROLE_LABELS[r]}
            </Button>
          ))}
        </div>
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            placeholder="Search by email or name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 rounded-md border border-border bg-transparent px-3 text-sm"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-surface disabled:opacity-50"
          >
            Search
          </button>
        </form>
      </div>

      <p className="text-sm text-muted">{totalCount} users</p>

      <Card>
        <Card.Content className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-separator text-left">
                  <th className="px-4 py-3 font-medium text-muted">User</th>
                  <th className="px-4 py-3 font-medium text-muted">Role</th>
                  <th className="px-4 py-3 font-medium text-muted">Joined</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-12 text-center text-muted">
                      {search || currentRole !== 'all'
                        ? 'No users match your filters.'
                        : 'No users yet.'}
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={user.id} className="border-b border-separator hover:bg-surface">
                      <td className="px-4 py-3">
                        <p className="font-medium">{user.full_name ?? user.email}</p>
                        {user.full_name && <p className="text-xs text-muted">{user.email}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={ROLE_BADGE_COLOR[user.role] ?? 'default'}>
                          {ROLE_LABELS[user.role] ?? user.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {new Date(user.created_at).toLocaleDateString()}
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
