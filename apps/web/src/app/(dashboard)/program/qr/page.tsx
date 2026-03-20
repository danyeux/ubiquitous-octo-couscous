export default function QrConfigurationPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>QR Code Configuration</h1>
      <p>Set up QR codes for stamp collection</p>

      <div style={{ marginTop: 24 }}>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Static QR Code</h2>
          <p>Generate a permanent QR code for your location.</p>
          {/* TODO: QR code preview, download button, print options */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>Dynamic QR Codes</h2>
          <p>Generate time-limited QR codes for individual transactions.</p>
          {/* TODO: Dynamic QR generation settings, expiry duration */}
        </section>
      </div>
    </main>
  );
}
