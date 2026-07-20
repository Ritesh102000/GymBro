"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatPaise } from "@/lib/domain";

type OptionStatus = "available" | "held" | "booked" | "unavailable";
type Option = {
  weekday: number;
  start_minute: number;
  available: boolean;
  occurrences: Array<{ date: string; status: OptionStatus }>;
};
type OptionsResponse = {
  timezone: string;
  start_date: string;
  session_price_paise: number;
  options: Option[];
};
type Quote = {
  session_count: number;
  total_price_paise: number;
  currency: string;
};

const days = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function firstPackageStartDate(): string {
  const date = new Date();
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function isPackageStartDay(value: string): boolean {
  const day = new Date(`${value}T12:00:00`).getDay();
  return day >= 1 && day <= 6;
}

function dateLabel(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function unavailableLabel(option: Option): string {
  const unavailable = (option.occurrences ?? []).filter(
    (occurrence) => occurrence.status !== "available",
  );
  if (unavailable.length === 0) return "Unavailable";
  const status = unavailable.some(
    (occurrence) => occurrence.status === "booked",
  )
    ? "Booked"
    : unavailable.some((occurrence) => occurrence.status === "held")
      ? "On hold"
      : "Unavailable";
  const dates = unavailable
    .map((occurrence) =>
      new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
      }).format(new Date(`${occurrence.date}T12:00:00`)),
    )
    .join(", ");
  return `${status} · ${dates}`;
}

function timeLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = String(minutes % 60).padStart(2, "0");
  return `${String(hour).padStart(2, "0")}:${minute}`;
}

export function PackageBooker({
  trainerId,
  trainerName,
}: {
  trainerId: string;
  trainerName: string;
}) {
  const [startDate, setStartDate] = useState(firstPackageStartDate);
  const [options, setOptions] = useState<OptionsResponse | null>(null);
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [quote, setQuote] = useState<Quote | null>(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const selections = useMemo(
    () =>
      Object.entries(selected)
        .map(([weekday, start]) => ({
          weekday: Number(weekday),
          start_minute: start,
        }))
        .sort((a, b) => a.weekday - b.weekday),
    [selected],
  );

  useEffect(() => {
    // A changed package start intentionally resets the previous selection.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected({});
    setQuote(null);
    setStatus("Loading available times…");
    fetch(
      `/api/backend/catalog/trainers/${trainerId}/recurring-options?start_date=${startDate}`,
    )
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(
            body.message ??
              body.error?.message ??
              "Could not load availability",
          );
        setOptions(body);
        setStatus("");
      })
      .catch((error: Error) => setStatus(error.message));
  }, [trainerId, startDate]);

  function choose(option: Option) {
    if (!option.available) return;
    setQuote(null);
    setSelected((current) =>
      current[option.weekday] === option.start_minute
        ? Object.fromEntries(
            Object.entries(current).filter(
              ([day]) => Number(day) !== option.weekday,
            ),
          )
        : { ...current, [option.weekday]: option.start_minute },
    );
  }

  async function request(path: string, body: object) {
    const response = await fetch(`/api/backend/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify(body),
    });
    const value = await response.json();
    if (!response.ok)
      throw new Error(
        value.message ?? value.error?.message ?? "Request failed",
      );
    return value;
  }

  const packageInput = {
    trainer_id: trainerId,
    start_date: startDate,
    selections,
  };
  function changeStartDate(value: string) {
    if (!isPackageStartDay(value)) {
      setStatus(
        "Package start may be any Monday through Saturday, but not Sunday.",
      );
      return;
    }
    setStartDate(value);
  }
  async function calculate() {
    setLoading(true);
    setStatus("");
    try {
      setQuote(await request("package-enrollments/quote", packageInput));
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function pay() {
    setLoading(true);
    setStatus("Holding all selected sessions…");
    try {
      const enrollment = await request("package-enrollments", packageInput);
      setStatus("Creating secure upfront payment…");
      const order = await request("payments/orders", {
        enrollment_id: enrollment.id,
      });
      setStatus("Confirming sandbox payment…");
      await request(`payments/orders/${order.id}/sandbox-capture`, {});
      setStatus("success");
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const grouped =
    options?.options.reduce<Record<number, Option[]>>((all, option) => {
      (all[option.weekday] ??= []).push(option);
      return all;
    }, {}) ?? {};
  return (
    <section id="package" className="packageBuilder contentCard">
      <span className="eyebrow">RECURRING COACHING PACKAGE</span>
      <h2>Choose your weekly rhythm with {trainerName}</h2>
      <p>
        Pick one time on 3–6 different days. The schedule runs for 21 days from
        your chosen start date. Every 7-day window has the same selected classes;
        Sunday is always rest.
      </p>
      <label className="weekPicker">
        <span>
          Package starts
          <strong>{dateLabel(startDate)}</strong>
        </span>
        <input
          type="date"
          value={startDate}
          min={firstPackageStartDate()}
          onChange={(event) => changeStartDate(event.target.value)}
        />
      </label>
      <div className="availabilityGrid">
        {Object.entries(grouped)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([weekday, slots]) => (
            <div className="dayColumn" key={weekday}>
              <strong>{days[Number(weekday)]}</strong>
              <small>
                {selected[Number(weekday)] === undefined
                  ? "Rest day"
                  : "Selected"}
              </small>
              {slots.map((slot) => (
                <button
                  type="button"
                  className={
                    !slot.available
                      ? "timeChoice unavailable"
                      : selected[slot.weekday] === slot.start_minute
                        ? "timeChoice selected"
                        : "timeChoice"
                  }
                  onClick={() => choose(slot)}
                  disabled={!slot.available}
                  title={
                    slot.available
                      ? "Available for all three weeks"
                      : unavailableLabel(slot)
                  }
                  key={`${slot.weekday}-${slot.start_minute}`}
                >
                  <span>{timeLabel(slot.start_minute)}</span>
                  <small>
                    {slot.available ? "Available" : unavailableLabel(slot)}
                  </small>
                </button>
              ))}
            </div>
          ))}
      </div>
      <div className="packageSummary">
        <div>
          <small>TRAINING DAYS/WEEK</small>
          <strong>{selections.length} / 3–6</strong>
        </div>
        <div>
          <small>TOTAL SESSIONS</small>
          <strong>{selections.length * 3}</strong>
        </div>
        <div>
          <small>PRICE PER HOUR</small>
          <strong>{formatPaise(options?.session_price_paise ?? 0)}</strong>
        </div>
      </div>
      {status === "success" ? (
        <div className="successPanel">
          <strong>Payment verified. You are now a client.</strong>
          <span>Your 3-week schedule and private trainer chat are ready.</span>
          <div>
            <Link className="primaryButton" href="/bookings">
              View schedule
            </Link>{" "}
            <Link className="textButton" href="/messages">
              Message trainer →
            </Link>
          </div>
        </div>
      ) : (
        <>
          <button
            className="primaryButton"
            type="button"
            disabled={selections.length < 3 || selections.length > 6 || loading}
            onClick={calculate}
          >
            {loading ? "Working…" : "Review total"}
          </button>
          {quote && (
            <div className="checkoutPanel">
              <div>
                <span>3 weeks · {quote.session_count} one-hour sessions</span>
                <strong>{formatPaise(quote.total_price_paise)} upfront</strong>
              </div>
              <button
                type="button"
                className="primaryButton"
                onClick={pay}
                disabled={loading}
              >
                Pay & become a client
              </button>
            </div>
          )}
          {status && (
            <p className="formError" role="status">
              {status}
            </p>
          )}
        </>
      )}
      <small>
        Availability is held for 10 minutes during checkout. No float currency
        math is used.
      </small>
    </section>
  );
}
