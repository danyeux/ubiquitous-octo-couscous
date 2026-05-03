import {
  LoadingBackLink,
  LoadingFiltersRow,
  LoadingPageTitle,
  LoadingTableCard,
} from '@/components/dashboard/loading-skeletons';

export default function DashboardActivityLoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <LoadingBackLink />
      <LoadingPageTitle width="w-40" />
      <LoadingFiltersRow />
      <LoadingTableCard rows={8} />
    </div>
  );
}
