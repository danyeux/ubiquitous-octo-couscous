'use client';

import { Card, Button } from '@heroui/react';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <Card className="max-w-md w-full">
        <Card.Content className="p-6 text-center">
          <h2 className="text-lg font-semibold mb-2">Something went wrong</h2>
          <p className="text-sm text-muted mb-4">
            {error.message || 'An unexpected error occurred.'}
          </p>
          <Button size="sm" onPress={reset}>Try Again</Button>
        </Card.Content>
      </Card>
    </div>
  );
}
