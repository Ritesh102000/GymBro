"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        email: data.get("email"),
        password: data.get("password"),
        display_name: data.get("name"),
        terms_version: "2026-01",
        privacy_version: "2026-01",
      }),
    });
    setLoading(false);
    if (!response.ok) {
      const body = (await response.json()) as { message?: string };
      setError(body.message ?? "Unable to create account");
      return;
    }
    router.push("/");
    router.refresh();
  }
  return (
    <main className="authPage">
      <section className="authStory register">
        <Link href="/" className="brand light">
          <span className="brandMark">G</span>
          <span>GymBro</span>
        </Link>
        <div>
          <span className="eyebrow">START STRONG</span>
          <h1>
            Your plan.
            <br />
            Your pace. <em>Your coach.</em>
          </h1>
          <p>One account keeps iOS, Android and Web in sync.</p>
        </div>
        <small>Your data stays private and under your control.</small>
      </section>
      <section className="authPanel">
        <form onSubmit={submit}>
          <span className="eyebrow">CREATE ACCOUNT</span>
          <h2>Let&apos;s get moving</h2>
          <label>
            Name
            <input
              name="name"
              required
              maxLength={100}
              placeholder="Your name"
            />
          </label>
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={12}
              required
              placeholder="At least 12 characters"
            />
          </label>
          {error && (
            <div className="formError" role="alert">
              {error}
            </div>
          )}
          <button className="primaryButton full" disabled={loading}>
            {loading ? "Creating…" : "Create account"}
          </button>
          <div className="formFooter">
            <span>
              Already a member? <Link href="/login">Sign in</Link>
            </span>
          </div>
        </form>
      </section>
    </main>
  );
}
