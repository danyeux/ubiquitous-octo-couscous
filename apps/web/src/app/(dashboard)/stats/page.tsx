export default function StatsPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Statistics &amp; Analytics</h1>
      <p>Insights into your loyalty program performance</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginTop: 24 }}>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>Total Stamps Collected</h3>
          <p style={{ fontSize: 32, fontWeight: 'bold' }}>--</p>
        </div>

        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>Total Redemptions</h3>
          <p style={{ fontSize: 32, fontWeight: 'bold' }}>--</p>
        </div>

        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>Avg. Visits per Customer</h3>
          <p style={{ fontSize: 32, fontWeight: 'bold' }}>--</p>
        </div>

        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>Retention Rate</h3>
          <p style={{ fontSize: 32, fontWeight: 'bold' }}>--%</p>
        </div>
      </div>

      <div style={{ marginTop: 32 }}>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Stamps Over Time</h2>
          <p style={{ color: '#888', textAlign: 'center', padding: 40 }}>Chart placeholder - stamps collected per day/week/month</p>
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>Customer Growth</h2>
          <p style={{ color: '#888', textAlign: 'center', padding: 40 }}>Chart placeholder - new customers over time</p>
        </section>
      </div>

      {/* TODO: Integrate charting library, date range picker, export data */}
    </main>
  );
}
