'use client';

import { Card, Button } from '@heroui/react';

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <Card className="max-w-md w-full p-6 text-center">
        <h2 className="text-lg font-semibold mb-2">Something went wrong</h2>
        <p className="text-sm text-muted mb-4">
          We couldn't load this dashboard view. Try again, or refresh the page in a moment.
        </p>
        <Button variant="primary" size="sm" onPress={reset}>
          Try Again
        </Button>
      </Card>
    </div>
  );
}
