import Link from 'next/link';
import { SurfaceCard } from '@/components/server-ui';

export default function CollectionMethodsPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Collection Methods</h1>
      <p className="mb-6 text-muted">Dashboard of all stamp collection methods available for your program</p>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(248px,1fr))] gap-4">
        <SurfaceCard className="p-4">
          <h2 className="text-lg font-semibold">NFC Tags</h2>
          <p className="mt-2 text-sm text-muted">Customers tap their phone on an NFC tag at your location.</p>
          <p className="mt-2 text-sm">
            <span className="font-medium">Status:</span> Not configured
          </p>
          <Link href="/dashboard/program/nfc" className="mt-3 block text-sm">
            Configure NFC
          </Link>
        </SurfaceCard>

        <SurfaceCard className="p-4">
          <h2 className="text-lg font-semibold">QR Codes</h2>
          <p className="mt-2 text-sm text-muted">Customers scan a QR code to collect stamps.</p>
          <p className="mt-2 text-sm">
            <span className="font-medium">Status:</span> Not configured
          </p>
          <Link href="/dashboard/program/qr" className="mt-3 block text-sm">
            Configure QR
          </Link>
        </SurfaceCard>

        <SurfaceCard className="p-4">
          <h2 className="text-lg font-semibold">Manual Entry</h2>
          <p className="mt-2 text-sm text-muted">Staff manually awards stamps via the dashboard.</p>
          <p className="mt-2 text-sm">
            <span className="font-medium">Status:</span> Available
          </p>
        </SurfaceCard>
      </div>
    </div>
  );
}
