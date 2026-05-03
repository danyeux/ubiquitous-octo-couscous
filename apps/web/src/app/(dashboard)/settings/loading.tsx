import { Skeleton } from '@heroui/react';

function WidgetSectionSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="widget">
      <div className="widget__header">
        <Skeleton className="h-4 w-40 rounded-md" />
      </div>
      <div className="widget__content">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: rows }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
          <Skeleton className="h-10 w-32 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function SettingsLoading() {
  return (
    <div>
      <Skeleton className="mb-6 h-8 w-40 rounded-lg" />
      <div className="space-y-6">
        <WidgetSectionSkeleton rows={2} />
        <WidgetSectionSkeleton rows={3} />
        <WidgetSectionSkeleton rows={3} />
        <WidgetSectionSkeleton rows={2} />
      </div>
    </div>
  );
}
