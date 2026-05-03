import { SkeletonBlock, SurfaceCard } from '@/components/server-ui';

function cx(...classNames: Array<string | false | null | undefined>) {
  return classNames.filter(Boolean).join(' ');
}

export function LoadingBackLink() {
  return <SkeletonBlock className="mb-6 h-5 w-32 rounded-md" />;
}

export function LoadingPageTitle({
  className,
  width = 'w-56',
}: {
  className?: string;
  width?: string;
}) {
  return <SkeletonBlock className={cx('mb-6 h-8 rounded-lg', width, className)} />;
}

export function LoadingParagraph({ lines = 2 }: { lines?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, index) => (
        <SkeletonBlock
          key={index}
          className={cx('h-4 rounded-md', index === lines - 1 ? 'w-3/5' : 'w-full')}
        />
      ))}
    </div>
  );
}

export function LoadingCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <SurfaceCard className={cx('p-6', className)}>{children}</SurfaceCard>;
}

export function LoadingWidget({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <SurfaceCard className={cx('flex min-h-0 flex-col p-0', className)}>{children}</SurfaceCard>;
}

export function LoadingWidgetHeader({
  hasControl = false,
  titleWidth = 'w-40',
}: {
  hasControl?: boolean;
  titleWidth?: string;
}) {
  return (
    <div className="flex h-auto flex-col gap-3 border-b border-separator px-6 py-4 sm:flex-row sm:items-start sm:justify-between">
      <SkeletonBlock className={cx('h-6 rounded-md', titleWidth)} />
      {hasControl ? <SkeletonBlock className="h-9 w-52 rounded-xl" /> : null}
    </div>
  );
}

export function LoadingKpiGrid() {
  return (
    <div className="grid flex-1 auto-rows-fr grid-cols-1 gap-3 p-4 sm:grid-cols-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <SurfaceCard key={index} className="flex min-h-[172px] flex-col overflow-hidden p-4">
          <div className="space-y-3">
            <SkeletonBlock className="h-4 w-28 rounded-md" />
            <div className="flex items-center justify-between gap-3">
              <SkeletonBlock className="h-8 w-20 rounded-lg" />
              <SkeletonBlock className="h-6 w-24 rounded-full" />
            </div>
          </div>
          <SkeletonBlock className="-mx-4 -mb-4 mt-auto h-16 rounded-b-2xl rounded-t-none" />
        </SurfaceCard>
      ))}
    </div>
  );
}

export function LoadingProgramWidgetBody() {
  return (
    <div className="flex flex-1 flex-col gap-5 p-6">
      <div className="flex justify-center">
        <SkeletonBlock className="h-52 w-full max-w-xs rounded-2xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <SkeletonBlock className="h-3 w-20 rounded-md" />
            <SkeletonBlock className="h-4 w-28 rounded-md" />
          </div>
        ))}
      </div>
      <SkeletonBlock className="h-px w-full rounded-none" />
      <div className="space-y-3">
        <SkeletonBlock className="h-3 w-28 rounded-md" />
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-3 rounded-2xl border border-separator px-4 py-3"
          >
            <SkeletonBlock className="h-4 w-36 rounded-md" />
            <SkeletonBlock className="h-6 w-10 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoadingFiltersRow() {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <SkeletonBlock className="h-10 w-40 rounded-xl" />
      <SkeletonBlock className="h-10 w-32 rounded-xl" />
      <SkeletonBlock className="h-10 w-36 rounded-xl" />
      <SkeletonBlock className="h-10 w-32 rounded-xl" />
      <SkeletonBlock className="h-10 w-full min-w-[220px] flex-1 rounded-xl" />
    </div>
  );
}

export function LoadingTableCard({ rows = 6 }: { rows?: number }) {
  return (
    <LoadingCard className="flex min-h-0 flex-1 flex-col p-0">
      <div className="border-b border-separator px-6 py-4">
        <div className="grid grid-cols-[1.4fr_0.8fr_1fr_1fr_0.6fr] gap-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <SkeletonBlock key={index} className="h-4 rounded-md" />
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col px-6 py-2">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="grid grid-cols-[1.4fr_0.8fr_1fr_1fr_0.6fr] gap-4 border-b border-separator/70 py-4 last:border-b-0">
            {Array.from({ length: 5 }).map((_, cellIndex) => (
              <SkeletonBlock
                key={cellIndex}
                className={cx('h-4 rounded-md', cellIndex === 0 ? 'w-4/5' : 'w-full')}
              />
            ))}
          </div>
        ))}
      </div>
    </LoadingCard>
  );
}
