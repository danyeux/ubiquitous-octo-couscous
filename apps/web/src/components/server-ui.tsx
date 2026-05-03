import type { ReactNode } from 'react';

function cx(...classNames: Array<string | false | null | undefined>) {
  return classNames.filter(Boolean).join(' ');
}

const BADGE_STYLES = {
  accent: 'bg-accent/10 text-accent',
  danger: 'bg-danger/10 text-danger',
  default: 'bg-default text-default-foreground',
  success: 'bg-success/10 text-success',
} as const;

type SurfaceCardProps = {
  children: ReactNode;
  className?: string;
};

type SurfaceBadgeProps = {
  children: ReactNode;
  className?: string;
  color?: keyof typeof BADGE_STYLES;
};

export function SurfaceCard({ children, className }: SurfaceCardProps) {
  return (
    <div className={cx('rounded-xl border border-separator bg-surface shadow-sm', className)}>
      {children}
    </div>
  );
}

export function SurfaceBadge({ children, className, color = 'default' }: SurfaceBadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        BADGE_STYLES[color],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div className={cx('animate-pulse rounded-xl bg-default', className)} aria-hidden="true" />
  );
}
