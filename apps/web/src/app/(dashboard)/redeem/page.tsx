'use client';

import { useState } from 'react';

export default function RedeemPage() {
  const [customerId, setCustomerId] = useState('');

  async function handleRedeem(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // TODO: Implement reward redemption via API
    console.log('Redeem for customer:', customerId);
  }

  return (
    <main style={{ padding: 24 }}>
      <h1>Redeem Rewards</h1>
      <p>Process reward redemptions for customers</p>

      <div style={{ marginTop: 24 }}>
        <form onSubmit={handleRedeem} style={{ maxWidth: 400 }}>
          <div style={{ marginBottom: 16 }}>
            <label htmlFor="customerId">Customer ID or Code</label>
            <br />
            <input
              id="customerId"
              type="text"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              placeholder="Enter customer ID or scan code"
              required
              style={{ width: '100%', padding: 8 }}
            />
          </div>

          <button type="submit" style={{ padding: '10px 24px' }}>
            Look Up Customer
          </button>
        </form>

        <section style={{ marginTop: 32, border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>Recent Redemptions</h2>
          <p style={{ color: '#888' }}>No recent redemptions.</p>
          {/* TODO: List of recent redemptions with timestamps */}
        </section>
      </div>
    </main>
  );
}
