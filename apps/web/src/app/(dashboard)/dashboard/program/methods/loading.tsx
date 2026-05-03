import {
  LoadingCard,
  LoadingPageTitle,
  LoadingParagraph,
} from '@/components/dashboard/loading-skeletons';
import { SkeletonBlock } from '@/components/server-ui';

export default function CollectionMethodsLoading() {
  return (
    <div>
      <LoadingPageTitle width="w-64" />
      <div className="mb-6 max-w-2xl">
        <LoadingParagraph lines={2} />
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(248px,1fr))] gap-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <LoadingCard key={index} className="space-y-4 p-4">
            <SkeletonBlock className="h-6 w-32 rounded-md" />
            <LoadingParagraph lines={2} />
            <SkeletonBlock className="h-4 w-24 rounded-md" />
            <SkeletonBlock className="h-4 w-28 rounded-md" />
          </LoadingCard>
        ))}
      </div>
    </div>
  );
}
