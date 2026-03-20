export default function ApiKeysPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>API Keys</h1>
      <p>Manage API keys for integrating BonusCard with your systems</p>

      <div style={{ marginTop: 24 }}>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Your API Keys</h2>
          <p style={{ color: '#888' }}>No API keys created yet.</p>
          <button style={{ padding: '8px 16px', marginTop: 8 }}>Generate New API Key</button>
          {/* TODO: API key list with name, prefix, created date, last used, revoke button */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>API Documentation</h2>
          <p>Use the BonusCard API to integrate stamp collection and redemption into your POS system or custom applications.</p>
          <ul>
            <li>Base URL: <code>https://api.bonuscard.app/v1</code></li>
            <li>Authentication: Bearer token</li>
            <li>Rate limit: 1000 requests/minute</li>
          </ul>
          {/* TODO: Link to full API docs */}
        </section>
      </div>
    </main>
  );
}
