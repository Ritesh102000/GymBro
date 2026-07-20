import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PackageBooker } from "@/components/package-booker";
import { backendRequest } from "@/lib/backend";
import { formatPaise, trainerFromApi, type ApiTrainer } from "@/lib/domain";

export default async function TrainerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const response = await backendRequest(
    `/api/v1/catalog/trainers/${encodeURIComponent(id)}`,
  );
  if (!response.ok) notFound();
  const apiTrainer = (await response.json()) as ApiTrainer;
  const trainer = trainerFromApi(apiTrainer);
  return (
    <AppShell>
      <div className="page">
        <Link href="/" className="backLink">
          ← Back to trainers
        </Link>
        <section className="profileHero">
          <div className={`trainerPortrait large ${trainer.accent}`}>
            {trainer.name
              .split(" ")
              .map((part) => part[0])
              .join("")}
          </div>
          <div>
            <span className="verified">✓ VERIFIED TRAINER</span>
            <h1>{trainer.name}</h1>
            <p>{trainer.headline}</p>
            <div className="chips">
              {trainer.specializations.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
            <p>
              {trainer.reviews} verified ratings · {trainer.rating.toFixed(1)}{" "}
              average
            </p>
          </div>
          <div className="bookingCard">
            <small>ONE-HOUR SESSION</small>
            <strong>{formatPaise(trainer.pricePaise)}</strong>
            <span>Choose 3–6 days/week for 3 weeks</span>
            <a className="primaryButton full" href="#package">
              Build package
            </a>
            <small>Full package paid upfront</small>
          </div>
        </section>
        <div className="profileColumns">
          <section className="contentCard">
            <h2>Coaching that fits real life</h2>
            <p>
              Build a consistent three-week schedule around this trainer&apos;s
              real availability. Your selected one-hour times repeat each week.
            </p>
            <h3>Languages</h3>
            <p>{trainer.languages.join(" · ")}</p>
          </section>
          <section className="contentCard">
            <h2>Package rules</h2>
            <p>
              Exactly 3 weeks · 3 to 6 training days each week · same weekday
              and time weekly · payment upfront.
            </p>
            <p>
              Once payment is verified, your trainer relationship and private
              chat unlock automatically.
            </p>
          </section>
        </div>
        <PackageBooker trainerId={apiTrainer.id} trainerName={trainer.name} />
      </div>
    </AppShell>
  );
}
