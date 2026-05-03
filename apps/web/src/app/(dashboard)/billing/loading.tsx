import {
  LoadingCard,
  LoadingPageTitle,
  LoadingParagraph,
} from '@/components/dashboard/loading-skeletons';
import { SkeletonBlock } from '@/components/server-ui';

function BillingCardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <LoadingCard className="p-0">
      <div className="space-y-0">
        <div className="flex items-center gap-3 px-6 pb-0 pt-6">
          <SkeletonBlock className="h-6 w-40 rounded-md" />
          <SkeletonBlock className="h-5 w-16 rounded-full" />
        </div>
        <div className="space-y-3 p-6">
          {Array.from({ length: rows }).map((_, index) => (
            <div key={index} className="flex items-center gap-3">
              <SkeletonBlock className="size-2 rounded-full" />
              <SkeletonBlock className="h-4 w-full rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </LoadingCard>
  );
}

export default function BillingLoading() {
  return (
    <div>
      <LoadingPageTitle width="w-60" />
      <div className="space-y-6">
        <BillingCardSkeleton rows={5} />
        <LoadingCard className="p-0">
          <div className="space-y-4 px-6 pb-6 pt-6">
            <div className="flex items-center gap-3">
              <SkeletonBlock className="h-6 w-40 rounded-md" />
              <SkeletonBlock className="h-5 w-16 rounded-full" />
            </div>
            <LoadingParagraph lines={2} />
          </div>
        </LoadingCard>
        <LoadingCard className="p-0">
          <div className="space-y-4 px-6 pb-6 pt-6">
            <div className="flex items-center gap-3">
              <SkeletonBlock className="h-6 w-36 rounded-md" />
              <SkeletonBlock className="h-5 w-16 rounded-full" />
            </div>
            <LoadingParagraph lines={3} />
          </div>
        </LoadingCard>
      </div>
    </div>
  );
}
