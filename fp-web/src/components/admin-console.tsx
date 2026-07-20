"use client";

import { useEffect, useState } from "react";
type Application = {
  id: string;
  status: string;
  bio: string;
  years_experience: number;
  specializations: string[];
  languages: string[];
};
export function AdminConsole({ email }: { email: string }) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("123456");
  const [needsMfa, setNeedsMfa] = useState(false);
  const [status, setStatus] = useState("Loading review queue…");
  async function load() {
    const response = await fetch("/api/backend/admin/trainer-applications");
    if (response.ok) {
      setApplications((await response.json()).data);
      setNeedsMfa(false);
      setStatus("");
    } else if (response.status === 401 || response.status === 403) {
      setNeedsMfa(true);
      setStatus(
        "Confirm a one-time code before accessing sensitive review actions.",
      );
    } else setStatus("Could not load review queue.");
  }
  useEffect(() => {
    // Fetch completion, not the effect body, performs the state updates.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);
  async function startMfa() {
    const response = await fetch("/api/auth/otp/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: email, purpose: "sign_in" }),
    });
    const body = await response.json();
    if (response.ok) {
      setChallenge(body.challenge_id);
      setStatus("Code sent. Local test code is 123456.");
    } else setStatus(body.message ?? "Could not start verification.");
  }
  async function verifyMfa() {
    const response = await fetch("/api/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challenge_id: challenge, code }),
    });
    const body = await response.json();
    if (response.ok) {
      setStatus("Verified. Loading queue…");
      await load();
    } else setStatus(body.message ?? "Code was not accepted.");
  }
  async function decide(id: string, decision: "approve" | "reject") {
    const reason = window.prompt(
      `Reason for ${decision}:`,
      decision === "approve"
        ? "Credentials and profile evidence verified."
        : "Submitted evidence could not be verified.",
    );
    if (!reason || reason.length < 10) return;
    const response = await fetch(
      `/api/backend/admin/trainer-applications/${id}/decision`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          decision,
          reason_code:
            decision === "approve"
              ? "evidence_verified"
              : "evidence_insufficient",
          reason,
        }),
      },
    );
    const body = await response.json();
    setStatus(
      response.ok
        ? `Application ${decision}d.`
        : (body.message ?? "Decision failed"),
    );
    if (response.ok) await load();
  }
  return (
    <div className="page">
      <span className="eyebrow">TRUST & SAFETY</span>
      <h1>Admin console</h1>
      <p>Trainer decisions require recent MFA and every outcome is audited.</p>
      {needsMfa && (
        <section className="contentCard mfaPanel">
          <h2>Recent MFA required</h2>
          <p>
            Verify the admin account before viewing PII-sensitive trainer
            evidence.
          </p>
          {!challenge ? (
            <button className="primaryButton" onClick={startMfa}>
              Send one-time code
            </button>
          ) : (
            <div className="inlineForm">
              <label>
                6-digit code
                <input
                  value={code}
                  inputMode="numeric"
                  maxLength={6}
                  onChange={(event) => setCode(event.target.value)}
                />
              </label>
              <button className="primaryButton" onClick={verifyMfa}>
                Verify & open console
              </button>
            </div>
          )}
        </section>
      )}{" "}
      {!needsMfa && (
        <section className="contentCard">
          <div className="sectionHead">
            <div>
              <span className="eyebrow">VERIFICATION QUEUE</span>
              <h2>Trainer applications</h2>
            </div>
            <span className="status">{applications.length} pending</span>
          </div>
          {applications.length ? (
            applications.map((item) => (
              <article className="adminApplication" key={item.id}>
                <div>
                  <span className={`status ${item.status}`}>
                    {item.status.replace("_", " ")}
                  </span>
                  <h3>{item.years_experience} years experience</h3>
                  <p>{item.bio}</p>
                  <div className="chips">
                    {item.specializations.map((value) => (
                      <span key={value}>{value}</span>
                    ))}
                  </div>
                  <small>{item.languages.join(" · ")}</small>
                </div>
                <div>
                  <button
                    className="primaryButton compact"
                    onClick={() => decide(item.id, "approve")}
                  >
                    Approve
                  </button>
                  <button
                    className="dangerButton"
                    onClick={() => decide(item.id, "reject")}
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))
          ) : (
            <p className="emptyHint">The review queue is clear.</p>
          )}
        </section>
      )}
      {status && <p className="statusNote">{status}</p>}
    </div>
  );
}
