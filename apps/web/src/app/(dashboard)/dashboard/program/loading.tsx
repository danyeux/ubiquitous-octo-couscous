import {
  LoadingBackLink,
  LoadingCard,
  LoadingPageTitle,
} from '@/components/dashboard/loading-skeletons';
import { SkeletonBlock } from '@/components/server-ui';

export default function ProgramLoading() {
  return (
    <div>
      <LoadingBackLink />
      <LoadingPageTitle width="w-56" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <LoadingCard>
          <div className="space-y-6">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <SkeletonBlock className="h-4 w-28 rounded-md" />
                <SkeletonBlock className="h-11 w-full rounded-xl" />
              </div>
            ))}
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <SkeletonBlock className="h-4 w-24 rounded-md" />
                  <SkeletonBlock className="h-10 w-full rounded-xl" />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-3">
              <SkeletonBlock className="h-10 w-24 rounded-xl" />
              <SkeletonBlock className="h-10 w-32 rounded-xl" />
            </div>
          </div>
        </LoadingCard>
        <LoadingCard>
          <div className="space-y-4">
            <SkeletonBlock className="h-6 w-32 rounded-md" />
            <SkeletonBlock className="h-56 w-full rounded-2xl" />
            <div className="space-y-2">
              <SkeletonBlock className="h-4 w-20 rounded-md" />
              <SkeletonBlock className="h-4 w-full rounded-md" />
              <SkeletonBlock className="h-4 w-2/3 rounded-md" />
            </div>
          </div>
        </LoadingCard>
      </div>
    </div>
  );
}
