export default function NfcManagementPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>NFC Tag Management</h1>
      <p>Manage your NFC tags for stamp collection</p>

      <div style={{ marginTop: 24 }}>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Registered Tags</h2>
          <p>No NFC tags registered yet.</p>
          {/* TODO: List of registered NFC tags with status, location, last used */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>Register New Tag</h2>
          <p>Tap an NFC tag to register it, or enter the tag ID manually.</p>
          {/* TODO: NFC tag registration form */}
        </section>
      </div>
    </main>
  );
}
