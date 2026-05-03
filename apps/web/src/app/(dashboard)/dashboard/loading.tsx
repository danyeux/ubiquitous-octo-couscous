import {
  LoadingKpiGrid,
  LoadingPageTitle,
  LoadingProgramWidgetBody,
  LoadingWidget,
  LoadingWidgetHeader,
} from '@/components/dashboard/loading-skeletons';

export default function DashboardOverviewLoading() {
  return (
    <div className="space-y-6">
      <LoadingPageTitle width="w-48" />

      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-[minmax(0,1.75fr)_minmax(320px,1fr)]">
        <LoadingWidget className="h-full">
          <LoadingWidgetHeader hasControl titleWidth="w-40" />
          <LoadingKpiGrid />
        </LoadingWidget>

        <LoadingWidget className="h-full">
          <LoadingWidgetHeader titleWidth="w-36" />
          <LoadingProgramWidgetBody />
        </LoadingWidget>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-stretch">
        <LoadingWidget className="h-full">
          <LoadingWidgetHeader titleWidth="w-44" />
          <div className="p-6 pt-2">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="space-y-2">
                <div className="h-4 w-56 rounded-md bg-default animate-pulse" />
                <div className="h-4 w-36 rounded-md bg-default animate-pulse" />
              </div>
              <div className="h-4 w-28 rounded-md bg-default animate-pulse" />
            </div>
            <div className="h-64 rounded-xl bg-default animate-pulse" />
          </div>
        </LoadingWidget>

        <LoadingWidget className="h-full">
          <LoadingWidgetHeader titleWidth="w-36" />
          <div className="flex flex-1 flex-col p-0">
            <div className="px-6 pb-2">
              <div className="h-px w-full rounded-none bg-separator" />
            </div>
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="grid grid-cols-[1.4fr_0.9fr_0.8fr] gap-4 border-b border-separator/70 px-6 py-4 last:border-b-0">
                <div className="space-y-2">
                  <div className="h-4 w-4/5 rounded-md bg-default animate-pulse" />
                  <div className="h-3 w-1/2 rounded-md bg-default animate-pulse" />
                </div>
                <div className="h-4 w-full rounded-md bg-default animate-pulse" />
                <div className="h-4 w-3/4 rounded-md bg-default animate-pulse" />
              </div>
            ))}
          </div>
        </LoadingWidget>
      </div>
    </div>
  );
}
