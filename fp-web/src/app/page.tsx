import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { TrainerCard } from "@/components/trainer-card";
import { backendRequest } from "@/lib/backend";
import {
  trainerFromApi,
  trainers as fallbackTrainers,
  type ApiTrainer,
} from "@/lib/domain";

export default async function DiscoverPage() {
  const response = await backendRequest("/api/v1/catalog/trainers?limit=20");
  const body = response.ok
    ? ((await response.json()) as { data: ApiTrainer[] })
    : null;
  const trainers = body?.data.map(trainerFromApi) ?? fallbackTrainers;
  return (
    <AppShell>
      <div className="page discoverPage">
        <section className="hero">
          <div>
            <span className="eyebrow">TRAIN SMARTER, TOGETHER</span>
            <h1>
              Find the coach who
              <br />
              <em>gets you.</em>
            </h1>
            <p>
              Verified trainers. Flexible sessions. A plan that moves with your
              life.
            </p>
            <div className="heroActions">
              <a href="#trainers" className="primaryButton">
                Explore trainers
              </a>
              <Link href="/workouts" className="textButton">
                See today&apos;s workout →
              </Link>
            </div>
          </div>
          <div className="heroVisual">
            <div className="orb one" />
            <div className="orb two" />
            <div className="heroStat top">
              <strong>12</strong>
              <span>
                workouts
                <br />
                completed
              </span>
            </div>
            <div className="heroFigure">GB</div>
            <div className="heroStat bottom">
              <strong>+18%</strong>
              <span>
                strength
                <br />
                this month
              </span>
            </div>
          </div>
        </section>
        <section id="trainers" className="section">
          <div className="sectionHead">
            <div>
              <span className="eyebrow">CURATED FOR YOU</span>
              <h2>Trainers worth showing up for</h2>
            </div>
            <button className="filterButton">
              Filters <span>3</span>
            </button>
          </div>
          <div className="trainerGrid">
            {trainers.map((trainer) => (
              <TrainerCard trainer={trainer} key={trainer.id} />
            ))}
          </div>
        </section>
        <section className="momentum">
          <div>
            <span className="eyebrow">YOUR MOMENTUM</span>
            <h2>Small wins. Serious progress.</h2>
          </div>
          <div className="metric">
            <strong>8</strong>
            <span>day streak</span>
          </div>
          <div className="metric">
            <strong>3</strong>
            <span>sessions this week</span>
          </div>
          <div className="metric">
            <strong>86%</strong>
            <span>plan completion</span>
          </div>
          <Link href="/progress">View progress →</Link>
        </section>
      </div>
    </AppShell>
  );
}
