export default function CollectionMethodsPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Collection Methods</h1>
      <p>Overview of all stamp collection methods available for your program</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16, marginTop: 24 }}>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>NFC Tags</h2>
          <p>Customers tap their phone on an NFC tag at your location.</p>
          <p><strong>Status:</strong> Not configured</p>
          <a href="/program/nfc">Configure NFC</a>
        </div>

        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>QR Codes</h2>
          <p>Customers scan a QR code to collect stamps.</p>
          <p><strong>Status:</strong> Not configured</p>
          <a href="/program/qr">Configure QR</a>
        </div>

        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>Manual Entry</h2>
          <p>Staff manually awards stamps via the dashboard.</p>
          <p><strong>Status:</strong> Available</p>
          {/* TODO: Manual entry settings */}
        </div>
      </div>
    </main>
  );
}
