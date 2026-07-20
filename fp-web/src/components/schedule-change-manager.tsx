"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Booking = {
  id: string;
  trainer_id: string;
  slot_id: string;
  status: string;
};
type Slot = { id: string; starts_at: string; ends_at: string };
type Change = {
  id: string;
  proposed_slot_id: string;
  requested_by: string;
  status: string;
  message: string | null;
  expires_at: string;
};

export function ScheduleChangeManager({ bookingId }: { bookingId: string }) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("Loading session…");
  async function load() {
    const bookingResponse = await fetch(`/api/backend/bookings/${bookingId}`);
    if (!bookingResponse.ok) {
      setStatus("This session is unavailable.");
      return;
    }
    const value = (await bookingResponse.json()) as Booking;
    setBooking(value);
    const end = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const [slotResponse, changesResponse] = await Promise.all([
      fetch(
        `/api/backend/catalog/trainers/${value.trainer_id}/slots?from=${encodeURIComponent(new Date().toISOString())}&to=${encodeURIComponent(end)}`,
      ),
      fetch(`/api/backend/bookings/${bookingId}/schedule-changes`),
    ]);
    if (slotResponse.ok)
      setSlots(
        (await slotResponse.json()).data.filter(
          (slot: Slot) =>
            new Date(slot.ends_at).getTime() -
              new Date(slot.starts_at).getTime() ===
            3_600_000,
        ),
      );
    if (changesResponse.ok) setChanges((await changesResponse.json()).data);
    setStatus("");
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // load is scoped to this booking and is intentionally refreshed by actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);
  async function act(path: string, body: object) {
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
  async function propose() {
    try {
      setStatus("Holding proposed time for approval…");
      await act(`bookings/${bookingId}/schedule-changes`, {
        proposed_slot_id: selected,
        message,
      });
      setSelected("");
      setMessage("");
      await load();
    } catch (error) {
      setStatus((error as Error).message);
    }
  }
  async function respond(id: string, accept: boolean) {
    try {
      setStatus(accept ? "Accepting new time…" : "Declining proposal…");
      await act(`schedule-changes/${id}/respond`, { accept });
      await load();
    } catch (error) {
      setStatus((error as Error).message);
    }
  }
  return (
    <div className="page">
      <Link href="/bookings" className="backLink">
        ← Back to schedule
      </Link>
      <span className="eyebrow">MUTUAL SCHEDULE CHANGE</span>
      <h1>Manage session timing</h1>
      <p>
        The current slot remains booked until the other person accepts. A
        proposed replacement is held for 24 hours and releases automatically if
        rejected or expired.
      </p>
      <div className="featureGrid">
        <section className="contentCard">
          <h2>Propose an available hour</h2>
          <label>
            Replacement time
            <select
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
            >
              <option value="">Select a slot</option>
              {slots.map((slot) => (
                <option value={slot.id} key={slot.id}>
                  {new Date(slot.starts_at).toLocaleString([], {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </option>
              ))}
            </select>
          </label>
          <label>
            Note
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Explain the timing change to your trainer or client"
              maxLength={500}
            />
          </label>
          <button
            className="primaryButton"
            disabled={!selected || booking?.status !== "confirmed"}
            onClick={propose}
          >
            Send timing proposal
          </button>
        </section>
        <section className="contentCard">
          <h2>Proposals</h2>
          {changes.length ? (
            changes.map((change) => (
              <div className="proposal" key={change.id}>
                <span className={`status ${change.status}`}>
                  {change.status}
                </span>
                <strong>
                  {slots.find((slot) => slot.id === change.proposed_slot_id)
                    ? new Date(
                        slots.find(
                          (slot) => slot.id === change.proposed_slot_id,
                        )!.starts_at,
                      ).toLocaleString()
                    : "Proposed replacement"}
                </strong>
                {change.message && <p>{change.message}</p>}
                {change.status === "proposed" && (
                  <div>
                    <button
                      className="primaryButton compact"
                      onClick={() => respond(change.id, true)}
                    >
                      Accept
                    </button>
                    <button
                      className="textButton"
                      onClick={() => respond(change.id, false)}
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="emptyHint">
              No timing proposals yet. Talk in Messages first so the change is
              expected.
            </p>
          )}
        </section>
      </div>
      {status && <p className="statusNote">{status}</p>}
      <Link href="/messages" className="textButton">
        Open private conversation →
      </Link>
    </div>
  );
}
