import { SurfaceBadge, SurfaceCard } from '@/components/server-ui';

export default function AdminSettingsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Platform Settings</h1>

      <div className="space-y-6 max-w-2xl">
        <SurfaceCard>
          <div className="p-6">
            <h2 className="text-lg font-semibold mb-1">General</h2>
            <p className="text-sm text-muted mb-4">Platform-wide configuration options.</p>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Registration</p>
                  <p className="text-xs text-muted">Allow new business registrations</p>
                </div>
                <SurfaceBadge color="success">Enabled</SurfaceBadge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Anonymous Stamps</p>
                  <p className="text-xs text-muted">Allow stamps without authentication</p>
                </div>
                <SurfaceBadge color="success">Enabled</SurfaceBadge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Anonymous Window</p>
                  <p className="text-xs text-muted">Days before anonymous stamps expire</p>
                </div>
                <p className="text-sm font-medium">30 days</p>
              </div>
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard>
          <div className="p-6">
            <h2 className="text-lg font-semibold mb-1">Tier Limits</h2>
            <p className="text-sm text-muted mb-4">Default limits for each subscription tier.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-separator text-left">
                    <th className="px-3 py-2 font-medium text-muted">Feature</th>
                    <th className="px-3 py-2 font-medium text-muted">Free</th>
                    <th className="px-3 py-2 font-medium text-muted">Starter</th>
                    <th className="px-3 py-2 font-medium text-muted">Pro</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-separator">
                    <td className="px-3 py-2">Programs</td>
                    <td className="px-3 py-2">1</td>
                    <td className="px-3 py-2">1</td>
                    <td className="px-3 py-2">5</td>
                  </tr>
                  <tr className="border-b border-separator">
                    <td className="px-3 py-2">Collection Methods</td>
                    <td className="px-3 py-2">1</td>
                    <td className="px-3 py-2">2</td>
                    <td className="px-3 py-2">All</td>
                  </tr>
                  <tr className="border-b border-separator">
                    <td className="px-3 py-2">NFC Tags</td>
                    <td className="px-3 py-2">1</td>
                    <td className="px-3 py-2">1</td>
                    <td className="px-3 py-2">5</td>
                  </tr>
                  <tr className="border-b border-separator">
                    <td className="px-3 py-2">Customers</td>
                    <td className="px-3 py-2">50</td>
                    <td className="px-3 py-2">500</td>
                    <td className="px-3 py-2">Unlimited</td>
                  </tr>
                  <tr className="border-b border-separator">
                    <td className="px-3 py-2">API Calls/Day</td>
                    <td className="px-3 py-2">—</td>
                    <td className="px-3 py-2">1,000</td>
                    <td className="px-3 py-2">Unlimited</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard>
          <div className="p-6">
            <h2 className="text-lg font-semibold mb-4">Danger Zone</h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Pause All Registrations</p>
                  <p className="text-xs text-muted">Temporarily block new business sign-ups</p>
                </div>
                <button
                  type="button"
                  disabled
                  className="rounded-lg px-3 py-1.5 text-sm text-muted opacity-60"
                >
                  Pause
                </button>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Export Platform Data</p>
                  <p className="text-xs text-muted">Download all platform data as CSV</p>
                </div>
                <button
                  type="button"
                  disabled
                  className="rounded-lg px-3 py-1.5 text-sm text-muted opacity-60"
                >
                  Export
                </button>
              </div>
            </div>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
