"use client";

import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { formatPaise } from "@/lib/domain";

type Booking = {
  id: string;
  status: string;
  week_index: number;
  day_ordinal: number;
  starts_at?: string;
  ends_at?: string;
};
type Enrollment = {
  id: string;
  trainer_id: string;
  status: string;
  timezone: string;
  weeks: number;
  days_per_week: number;
  session_count: number;
  total_price_paise: number;
  bookings: Booking[];
};
export function PackageSchedule({
  enrollments,
}: {
  enrollments: Enrollment[];
}) {
  const [expanded, setExpanded] = useState(enrollments[0]?.id ?? "");
  return (
    <div className="page">
      <span className="eyebrow">YOUR SCHEDULE</span>
      <h1>Three-week coaching packages</h1>
      <p>
        Every paid package keeps the same selected times for all three weeks.
        Coordinate changes inside Messages, then either participant can propose
        a replacement slot for the other to approve.
      </p>
      {enrollments.length ? (
        <div className="packageList">
          {enrollments.map((item) => (
            <section className="contentCard" key={item.id}>
              <div className="packageHeader">
                <div>
                  <span className={`status ${item.status}`}>
                    {item.status.replace("_", " ")}
                  </span>
                  <h2>
                    {item.days_per_week} days/week · {item.session_count}{" "}
                    sessions
                  </h2>
                  <p>
                    {item.weeks} weeks · {item.timezone} ·{" "}
                    {formatPaise(item.total_price_paise)} paid upfront
                  </p>
                </div>
                <button
                  onClick={() =>
                    setExpanded(expanded === item.id ? "" : item.id)
                  }
                >
                  {expanded === item.id ? "Hide" : "View schedule"}
                </button>
              </div>
              {expanded === item.id && (
                <div className="sessionGrid">
                  {item.bookings.map((booking) => (
                    <article key={booking.id}>
                      <small>
                        WEEK {Number(booking.week_index) + 1} · SESSION{" "}
                        {Number(booking.day_ordinal) + 1}
                      </small>
                      <strong>
                        {booking.starts_at
                          ? new Date(booking.starts_at).toLocaleString([], {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })
                          : "Time pending"}
                      </strong>
                      <span>{booking.status.replace("_", " ")}</span>
                      <Link href={`/bookings/${booking.id}` as Route}>
                        Manage timing →
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : (
        <section className="contentCard emptyState">
          <h2>No coaching package yet</h2>
          <p>
            Choose a verified trainer and reserve 3–6 recurring days per week.
          </p>
          <Link href="/" className="primaryButton">
            Find a trainer
          </Link>
        </section>
      )}
    </div>
  );
}
