export default function CustomersPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Customers</h1>
      <p>View and manage your loyalty program customers</p>

      <div style={{ marginTop: 24 }}>
        <div style={{ marginBottom: 16 }}>
          <input
            type="search"
            placeholder="Search customers by name, email, or phone..."
            style={{ width: '100%', maxWidth: 400, padding: 8 }}
            readOnly
          />
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #ddd', textAlign: 'left' }}>
              <th style={{ padding: 8 }}>Name</th>
              <th style={{ padding: 8 }}>Email</th>
              <th style={{ padding: 8 }}>Stamps</th>
              <th style={{ padding: 8 }}>Joined</th>
              <th style={{ padding: 8 }}>Last Visit</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={5} style={{ padding: 24, textAlign: 'center', color: '#888' }}>
                No customers yet. They will appear here once they join your program.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* TODO: Pagination, filters, export, customer detail modal */}
    </main>
  );
}
