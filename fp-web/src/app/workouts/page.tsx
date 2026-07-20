import { AppShell } from "@/components/app-shell";
export default function WorkoutsPage() {
  const exercises = [
    ["Goblet squat", "3 × 10"],
    ["Incline push-up", "3 × 8"],
    ["Romanian deadlift", "3 × 10"],
    ["Dead bug", "3 × 12"],
  ];
  return (
    <AppShell>
      <div className="page">
        <span className="eyebrow">TODAY · 38 MIN</span>
        <h1>Full body foundation</h1>
        <div className="workoutLayout">
          <section className="contentCard">
            <div className="progressBar">
              <span style={{ width: "25%" }} />
            </div>
            {exercises.map(([name, set], index) => (
              <div className="exerciseRow" key={name}>
                <span className="exerciseNumber">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <strong>{name}</strong>
                  <small>{set} · Rest 60 sec</small>
                </div>
                <button>Log set</button>
              </div>
            ))}
          </section>
          <aside className="contentCard">
            <span className="eyebrow">COACH NOTE</span>
            <p>
              Move with control today. Leave two good reps in the tank and tell
              me how your knee feels.
            </p>
            <strong>— Aisha</strong>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
