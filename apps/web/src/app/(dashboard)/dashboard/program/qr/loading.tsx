import {
  LoadingCard,
  LoadingPageTitle,
  LoadingParagraph,
} from '@/components/dashboard/loading-skeletons';
import { SkeletonBlock } from '@/components/server-ui';

export default function QrLoading() {
  return (
    <div>
      <LoadingPageTitle width="w-40" />
      <div className="mb-6 max-w-3xl">
        <LoadingParagraph lines={2} />
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <LoadingCard key={index}>
            <div className="space-y-4">
              <SkeletonBlock className="h-6 w-36 rounded-md" />
              <SkeletonBlock className="aspect-square w-full rounded-2xl" />
              <div className="space-y-2">
                <SkeletonBlock className="h-4 w-1/2 rounded-md" />
                <SkeletonBlock className="h-4 w-2/3 rounded-md" />
              </div>
            </div>
          </LoadingCard>
        ))}
      </div>
    </div>
  );
}
