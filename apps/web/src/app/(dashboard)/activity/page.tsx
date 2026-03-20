export default function ActivityPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Activity</h1>
      <p>Recent events and stamp collection activity</p>

      <div style={{ marginTop: 24 }}>
        <div style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
          <button style={{ padding: '6px 12px' }}>All</button>
          <button style={{ padding: '6px 12px' }}>Stamps</button>
          <button style={{ padding: '6px 12px' }}>Redemptions</button>
          <button style={{ padding: '6px 12px' }}>Registrations</button>
        </div>

        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 24, textAlign: 'center', color: '#888' }}>
          <p>No activity recorded yet.</p>
          <p>Events will appear here as customers interact with your program.</p>
        </div>
      </div>

      {/* TODO: Activity feed with real-time updates, date filters, event details */}
    </main>
  );
}
