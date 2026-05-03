import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="text-center space-y-4 max-w-md">
        <h1 className="text-6xl font-bold text-default-300">404</h1>
        <div className="space-y-2">
          <p className="text-lg font-semibold text-foreground">Page not found</p>
          <p className="text-sm text-muted">The page you requested does not exist or has moved.</p>
        </div>
        <Link href="/" className="button button--primary button--sm">
          Go Home
        </Link>
      </div>
    </div>
  );
}
