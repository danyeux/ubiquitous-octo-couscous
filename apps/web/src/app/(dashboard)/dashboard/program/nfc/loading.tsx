import {
  LoadingCard,
  LoadingPageTitle,
  LoadingParagraph,
} from '@/components/dashboard/loading-skeletons';
import { SkeletonBlock } from '@/components/server-ui';

export default function NfcLoading() {
  return (
    <div>
      <LoadingPageTitle width="w-64" />
      <div className="mb-6 flex items-center gap-3">
        <div className="min-w-0 flex-1 max-w-2xl">
          <LoadingParagraph lines={2} />
        </div>
        <SkeletonBlock className="h-5 w-16 rounded-full" />
      </div>

      <div className="space-y-4">
        <LoadingCard className="p-4">
          <div className="space-y-3">
            <SkeletonBlock className="h-6 w-36 rounded-md" />
            <LoadingParagraph lines={2} />
          </div>
        </LoadingCard>

        <LoadingCard>
          <div className="space-y-3">
            <SkeletonBlock className="h-6 w-48 rounded-md" />
            <LoadingParagraph lines={3} />
          </div>
        </LoadingCard>
      </div>
    </div>
  );
}
