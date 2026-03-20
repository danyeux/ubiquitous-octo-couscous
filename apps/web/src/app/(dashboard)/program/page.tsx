export default function ProgramPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Loyalty Program</h1>
      <p>Configure your loyalty program settings</p>

      <div style={{ marginTop: 24 }}>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Program Details</h2>
          <p>Name, description, and branding for your loyalty program.</p>
          {/* TODO: Program name, description, logo upload */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Reward Rules</h2>
          <p>Define how customers earn and redeem rewards.</p>
          {/* TODO: Stamps required, reward description, expiry rules */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>Collection Methods</h2>
          <ul>
            <li><a href="/program/nfc">NFC Tags</a></li>
            <li><a href="/program/qr">QR Codes</a></li>
            <li><a href="/program/methods">All Methods</a></li>
          </ul>
        </section>
      </div>
    </main>
  );
}
