import { AppShell } from "@/components/app-shell";
export default function SettingsPage() {
  return (
    <AppShell>
      <div className="page settings">
        <span className="eyebrow">YOUR ACCOUNT</span>
        <h1>Settings & privacy</h1>
        {[
          ["Profile", "Name, goals, units and time zone"],
          ["Sessions & devices", "Review and revoke signed-in devices"],
          ["Notifications", "Booking, workout and message preferences"],
          [
            "Privacy & consent",
            "AI assistance, media processing and analytics",
          ],
          ["Your data", "Request export or account deletion"],
        ].map(([title, copy]) => (
          <button className="settingRow" key={title}>
            <span>
              <strong>{title}</strong>
              <small>{copy}</small>
            </span>
            <span>→</span>
          </button>
        ))}
      </div>
    </AppShell>
  );
}
