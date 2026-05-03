import {
  LoadingCard,
  LoadingPageTitle,
  LoadingParagraph,
} from '@/components/dashboard/loading-skeletons';
import { SkeletonBlock } from '@/components/server-ui';

export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <LoadingPageTitle width="w-48" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.72fr)]">
        <LoadingCard>
          <div className="space-y-4">
            <SkeletonBlock className="h-6 w-40 rounded-md" />
            <LoadingParagraph lines={3} />
          </div>
        </LoadingCard>
        <LoadingCard>
          <div className="space-y-4">
            <SkeletonBlock className="h-6 w-32 rounded-md" />
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <SkeletonBlock key={index} className="h-10 w-full rounded-xl" />
              ))}
            </div>
          </div>
        </LoadingCard>
      </div>
    </div>
  );
}
