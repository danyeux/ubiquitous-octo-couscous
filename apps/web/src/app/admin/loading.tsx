import { SkeletonBlock } from '@/components/server-ui';

export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <SkeletonBlock className="h-8 w-48 rounded-lg" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonBlock key={i} className="h-32 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
