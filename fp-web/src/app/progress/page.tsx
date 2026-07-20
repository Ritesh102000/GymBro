import { AppShell } from "@/components/app-shell";
export default function ProgressPage() {
  return (
    <AppShell>
      <div className="page">
        <span className="eyebrow">LAST 30 DAYS</span>
        <h1>Your progress</h1>
        <div className="statGrid">
          <div>
            <strong>12</strong>
            <span>workouts</span>
            <small>↑ 3 from last month</small>
          </div>
          <div>
            <strong>86%</strong>
            <span>completion</span>
            <small>Personal best</small>
          </div>
          <div>
            <strong>4.8h</strong>
            <span>active time</span>
            <small>Consistent pace</small>
          </div>
        </div>
        <section className="contentCard chartCard">
          <div>
            <h2>Training consistency</h2>
            <p>Verified from completed workout logs</p>
          </div>
          <div className="bars">
            {[32, 48, 44, 70, 62, 88, 76, 92, 82, 95, 88, 100].map(
              (height, index) => (
                <span key={index} style={{ height: `${height}%` }} />
              ),
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
