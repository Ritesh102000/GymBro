import Link from "next/link";
import { formatPaise, type Trainer } from "@/lib/domain";
import { Icon } from "./icons";

export function TrainerCard({ trainer }: { trainer: Trainer }) {
  return (
    <article className="trainerCard">
      <div className={`trainerPortrait ${trainer.accent}`}>
        <span>
          {trainer.name
            .split(" ")
            .map((part) => part[0])
            .join("")}
        </span>
        <div className="onlineDot" />
      </div>
      <div className="trainerBody">
        <div className="trainerTitle">
          <div>
            <h3>{trainer.name}</h3>
            <p>{trainer.headline}</p>
          </div>
          <span className="rating">
            <Icon name="star" /> {trainer.rating}
          </span>
        </div>
        <div className="chips">
          {trainer.specializations.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
        <div className="trainerMeta">
          <span>
            <small>FROM</small>
            <strong>{formatPaise(trainer.pricePaise)} / session</strong>
          </span>
          <span>
            <small>NEXT AVAILABLE</small>
            <strong>{trainer.available}</strong>
          </span>
        </div>
        <Link href={`/trainers/${trainer.id}`} className="cardButton">
          View profile <Icon name="arrow" />
        </Link>
      </div>
    </article>
  );
}
