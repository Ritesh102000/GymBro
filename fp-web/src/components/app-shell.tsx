"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { userFromSession, type ClientUser } from "@/lib/client-session";
import { Icon } from "./icons";

const navigation = [
  ["/", "discover", "Discover"],
  ["/bookings", "calendar", "Bookings"],
  ["/workouts", "workout", "Workouts"],
  ["/progress", "progress", "Progress"],
  ["/messages", "messages", "Messages"],
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<ClientUser | null>(null);
  useEffect(() => {
    fetch("/api/auth/session")
      .then(async (response) => {
        setUser(response.ok ? userFromSession(await response.json()) : null);
      })
      .catch(() => setUser(null));
  }, []);
  const isTrainer = user?.roles.includes("trainer") ?? false;
  const isAdmin = user?.roles.includes("admin") ?? false;
  const initials =
    user?.profile?.display_name
      ?.split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ?? "GB";
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/" className="brand">
          <span className="brandMark">G</span>
          <span>GymBro</span>
        </Link>
        <nav>
          {navigation.map(([href, icon, label]) => (
            <Link
              key={href}
              href={href}
              className={pathname === href ? "navItem active" : "navItem"}
            >
              <Icon name={icon} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        {isTrainer && (
          <Link href="/trainer" className="trainerSwitch">
            <span className="avatar small">{initials}</span>
            <span>
              <strong>Trainer workspace</strong>
              <small>Availability and clients</small>
            </span>
            <Icon name="arrow" />
          </Link>
        )}
        {isAdmin && (
          <Link href={"/admin" as Route} className="trainerSwitch">
            <span className="avatar small">AD</span>
            <span>
              <strong>Admin console</strong>
              <small>Trust and safety</small>
            </span>
            <Icon name="arrow" />
          </Link>
        )}
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="mobileBrand">
            <span className="brandMark">G</span>GymBro
          </div>
          <div className="topActions">
            {user ? (
              <>
                <span className="streak">
                  {isTrainer ? "Trainer" : isAdmin ? "Admin" : "Member"} mode
                </span>
                <Link href="/settings" className="avatar">
                  {initials}
                </Link>
              </>
            ) : (
              <Link className="primaryButton compact" href="/login">
                Sign in
              </Link>
            )}
          </div>
        </header>
        {children}
      </main>
      <nav className="bottomNav">
        {navigation.map(([href, icon, label]) => (
          <Link
            key={href}
            href={href}
            className={pathname === href ? "active" : ""}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
