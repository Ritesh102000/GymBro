"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { userFromSession } from "@/lib/client-session";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: data.get("email"),
        password: data.get("password"),
        device_name: "GymBro Web",
      }),
    });
    setLoading(false);
    if (!response.ok) {
      const body = (await response.json()) as { message?: string };
      setError(body.message ?? "Unable to sign in");
      return;
    }
    const user = await fetch("/api/auth/session").then(async (result) =>
      result.ok ? userFromSession(await result.json()) : null,
    );
    const destination = user?.roles.includes("admin")
        ? "/admin"
        : user?.roles.includes("trainer")
          ? "/trainer"
          : "/";
    router.push(destination as Route);
    router.refresh();
  }
  return (
    <main className="authPage">
      <section className="authStory">
        <Link href="/" className="brand light">
          <span className="brandMark">G</span>
          <span>GymBro</span>
        </Link>
        <div>
          <span className="eyebrow">BUILD YOUR MOMENTUM</span>
          <h1>
            One session can
            <br />
            change your <em>week.</em>
          </h1>
          <p>Train with verified coaches who meet you where you are.</p>
        </div>
        <small>Available on iOS, Android and Web</small>
      </section>
      <section className="authPanel">
        <form onSubmit={submit}>
          <span className="eyebrow">WELCOME BACK</span>
          <h2>Sign in to GymBro</h2>
          <p>Keep your plan, bookings and progress in sync.</p>
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Your password"
            />
          </label>
          {error && (
            <div className="formError" role="alert">
              {error}
            </div>
          )}
          <button className="primaryButton full" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </button>
          <div className="demoAccounts">
            <small>LOCAL DEMO ACCOUNTS · PASSWORD GymBroDemo#2026</small>
            <code>demo.customer@example.invalid</code>
            <code>aisha.trainer@example.invalid</code>
            <code>demo.admin@example.invalid</code>
          </div>
          <div className="formFooter">
            <a href="#">Forgot password?</a>
            <span>
              New here? <Link href="/register">Create account</Link>
            </span>
          </div>
        </form>
      </section>
    </main>
  );
}
