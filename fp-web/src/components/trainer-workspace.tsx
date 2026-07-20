"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Range = { weekday: number; start_minute: number; end_minute: number };
type Weekly = { timezone: string; version: number; ranges: Range[] };
type Client = {
  id: string;
  name: string;
  status: string;
  enrollment_id: string;
  starts_at: string;
  ends_at: string;
};
type Enrollment = {
  id: string;
  client_id: string;
  status: string;
  session_count: number;
  total_price_paise: number;
};
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const minuteToTime = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const timeToMinute = (value: string) => {
  const [hour = 0, minute = 0] = value.split(":").map(Number);
  return hour * 60 + minute;
};

export function TrainerWorkspace({ name }: { name: string }) {
  const [weekly, setWeekly] = useState<Weekly>({
    timezone: "Asia/Kolkata",
    version: 0,
    ranges: [],
  });
  const [clients, setClients] = useState<Client[]>([]);
  const [packages, setPackages] = useState<Enrollment[]>([]);
  const [status, setStatus] = useState("Loading workspace…");
  const [saving, setSaving] = useState(false);
  async function load() {
    const [availability, clientList, enrollmentList] = await Promise.all([
      fetch("/api/backend/availability/weekly"),
      fetch("/api/backend/trainer/clients"),
      fetch("/api/backend/package-enrollments"),
    ]);
    if (!availability.ok) {
      setStatus("Could not load trainer workspace");
      return;
    }
    setWeekly(await availability.json());
    if (clientList.ok) setClients((await clientList.json()).data);
    if (enrollmentList.ok) setPackages((await enrollmentList.json()).data);
    setStatus("");
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);
  function toggle(weekday: number) {
    setWeekly((current) => ({
      ...current,
      ranges: current.ranges.some((range) => range.weekday === weekday)
        ? current.ranges.filter((range) => range.weekday !== weekday)
        : [...current.ranges, { weekday, start_minute: 360, end_minute: 600 }],
    }));
  }
  function edit(
    weekday: number,
    field: "start_minute" | "end_minute",
    value: string,
  ) {
    setWeekly((current) => ({
      ...current,
      ranges: current.ranges.map((range) =>
        range.weekday === weekday
          ? { ...range, [field]: timeToMinute(value) }
          : range,
      ),
    }));
  }
  async function save() {
    setSaving(true);
    setStatus("Saving and generating the next 8 weeks of slots…");
    const response = await fetch("/api/backend/availability/weekly", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        timezone: weekly.timezone,
        buffer_minutes: 0,
        version: weekly.version,
        ranges: weekly.ranges.map(({ weekday, start_minute, end_minute }) => ({
          weekday,
          start_minute,
          end_minute,
        })),
      }),
    });
    const body = await response.json();
    if (response.ok) {
      setWeekly(body);
      setStatus(`Saved. ${body.created ?? 0} new one-hour slots generated.`);
    } else setStatus(body.message ?? "Could not save availability");
    setSaving(false);
  }
  return (
    <div className="page">
      <span className="eyebrow">TRAINER WORKSPACE</span>
      <h1>Welcome, {name}</h1>
      <p>
        Control which Monday–Saturday hours customers can reserve for recurring
        three-week coaching. Sunday is always a rest day.
      </p>
      <div className="statGrid">
        <div>
          <strong>
            {String(
              clients.filter((item) => item.status === "active").length,
            ).padStart(2, "0")}
          </strong>
          <span>active clients</span>
          <small>Unlocked after verified payment</small>
        </div>
        <div>
          <strong>
            {packages.filter((item) => item.status === "active").length}
          </strong>
          <span>active packages</span>
          <small>3 weeks each</small>
        </div>
        <div>
          <strong>{weekly.ranges.length}</strong>
          <span>working days</span>
          <small>Maximum 6 package days</small>
        </div>
      </div>
      <section className="contentCard availabilityEditor">
        <div className="sectionHead">
          <div>
            <span className="eyebrow">WEEKLY AVAILABILITY</span>
            <h2>Your recurring working hours</h2>
          </div>
          <label>
            Timezone
            <input
              value={weekly.timezone}
              onChange={(event) =>
                setWeekly({ ...weekly, timezone: event.target.value })
              }
            />
          </label>
        </div>
        <div className="availabilityRows">
          {days.map((day, index) => {
            const weekday = index + 1;
            const range = weekly.ranges.find(
              (item) => item.weekday === weekday,
            );
            return (
              <div
                className={
                  range ? "availabilityRow enabled" : "availabilityRow"
                }
                key={day}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(range)}
                    onChange={() => toggle(weekday)}
                  />
                  <strong>{day}</strong>
                </label>
                {range ? (
                  <div>
                    <label>
                      From
                      <input
                        type="time"
                        value={minuteToTime(range.start_minute)}
                        onChange={(event) =>
                          edit(weekday, "start_minute", event.target.value)
                        }
                      />
                    </label>
                    <label>
                      Until
                      <input
                        type="time"
                        value={minuteToTime(range.end_minute)}
                        onChange={(event) =>
                          edit(weekday, "end_minute", event.target.value)
                        }
                      />
                    </label>
                    <span>1-hour slots</span>
                  </div>
                ) : (
                  <small>Not working</small>
                )}
              </div>
            );
          })}
        </div>
        <button className="primaryButton" disabled={saving} onClick={save}>
          {saving ? "Saving…" : "Save working hours"}
        </button>
        {status && <p className="statusNote">{status}</p>}
      </section>
      <div className="featureGrid">
        <section className="contentCard">
          <h2>Your clients</h2>
          {clients.length ? (
            clients.map((client) => (
              <div className="listRow" key={client.id}>
                <span>
                  <strong>{client.name}</strong>
                  <small>
                    {new Date(client.starts_at).toLocaleDateString()} –{" "}
                    {new Date(client.ends_at).toLocaleDateString()}
                  </small>
                </span>
                <Link href="/messages">Message</Link>
              </div>
            ))
          ) : (
            <p className="emptyHint">
              Clients appear after full upfront package payment is verified.
            </p>
          )}
        </section>
        <section className="contentCard">
          <h2>Package activity</h2>
          {packages.length ? (
            packages.map((item) => (
              <div className="listRow" key={item.id}>
                <span>
                  <strong>{item.session_count} sessions</strong>
                  <small>{item.status.replace("_", " ")}</small>
                </span>
                <Link href="/bookings">Manage</Link>
              </div>
            ))
          ) : (
            <p className="emptyHint">No package activity yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
