export default function SettingsPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Settings</h1>
      <p>Manage your business and account settings</p>

      <div style={{ marginTop: 24 }}>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Business Profile</h2>
          <p>Update your business name, address, and contact information.</p>
          {/* TODO: Business profile form */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Branding</h2>
          <p>Customize colors, logo, and appearance of your loyalty cards.</p>
          {/* TODO: Branding settings, color picker, logo upload */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
          <h2>Team Members</h2>
          <p>Manage staff access to the dashboard.</p>
          {/* TODO: Team member list, invite form, role management */}
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h2>Notifications</h2>
          <p>Configure email and push notification preferences.</p>
          {/* TODO: Notification toggles */}
        </section>
      </div>
    </main>
  );
}
