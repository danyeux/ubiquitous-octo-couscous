export default function OverviewPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Dashboard Overview</h1>
      <p>Welcome to your BonusCard dashboard</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginTop: 24 }}>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>Total Customers</h3>
          <p style={{ fontSize: 32, fontWeight: 'bold' }}>--</p>
        </div>

        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>Active Cards</h3>
          <p style={{ fontSize: 32, fontWeight: 'bold' }}>--</p>
        </div>

        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>Stamps Today</h3>
          <p style={{ fontSize: 32, fontWeight: 'bold' }}>--</p>
        </div>

        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>Redemptions</h3>
          <p style={{ fontSize: 32, fontWeight: 'bold' }}>--</p>
        </div>
      </div>

      {/* TODO: Add charts, recent activity feed, quick actions */}
    </main>
  );
}
