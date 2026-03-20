export default function BillingPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Billing &amp; Subscription</h1>
      <p>Manage your subscription plan and payment methods</p>

      <div style={{ marginTop: 24 }}>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Current Plan</h2>
          <p><strong>Plan:</strong> Free Trial</p>
          <p><strong>Status:</strong> Active</p>
          <p><strong>Renews:</strong> --</p>
          <button style={{ padding: '8px 16px', marginTop: 8 }}>Upgrade Plan</button>
          {/* TODO: Stripe checkout integration for plan upgrade */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Payment Method</h2>
          <p style={{ color: '#888' }}>No payment method on file.</p>
          <button style={{ padding: '8px 16px', marginTop: 8 }}>Add Payment Method</button>
          {/* TODO: Stripe Elements for card input */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>Invoice History</h2>
          <p style={{ color: '#888' }}>No invoices yet.</p>
          {/* TODO: List of past invoices with download links */}
        </section>
      </div>
    </main>
  );
}
