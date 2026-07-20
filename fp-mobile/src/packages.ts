import { api } from "./api";

export type RecurringOptionStatus =
  "available" | "held" | "booked" | "unavailable";
export type RecurringOption = {
  weekday: number;
  start_minute: number;
  available: boolean;
  occurrences: Array<{ date: string; status: RecurringOptionStatus }>;
};
export type RecurringOptions = {
  trainer_id: string;
  timezone: string;
  start_date: string;
  session_price_paise: number;
  options: RecurringOption[];
};
export type PackageInput = {
  trainer_id: string;
  start_date: string;
  selections: Array<{ weekday: number; start_minute: number }>;
};
export type PackageQuote = {
  start_date: string;
  session_count: number;
  session_price_paise: number;
  total_price_paise: number;
  currency: string;
};
export type PackageEnrollment = PackageQuote & {
  id: string;
  trainer_id: string;
  status: string;
  timezone: string;
  weeks: number;
  days_per_week: number;
  bookings: Array<{
    id: string;
    status: string;
    week_index: number;
    day_ordinal: number;
    starts_at?: string;
    ends_at?: string;
  }>;
};

function localDate(value: Date): string {
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("-");
}

export function firstPackageStartDate(): string {
  const date = new Date();
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return localDate(date);
}

export function movePackageStartDate(value: string, direction: -1 | 1): string {
  const date = new Date(`${value}T12:00:00`);
  do date.setDate(date.getDate() + direction);
  while (date.getDay() === 0);
  return localDate(date);
}

export const recurringOptions = (trainerId: string, startDate: string) =>
  api<RecurringOptions>(
    `/catalog/trainers/${encodeURIComponent(trainerId)}/recurring-options?start_date=${startDate}`,
  );
export const quotePackage = (input: PackageInput) =>
  api<PackageQuote>("/package-enrollments/quote", {
    method: "POST",
    body: JSON.stringify(input),
  });
export const createPackage = (input: PackageInput) =>
  api<PackageEnrollment>("/package-enrollments", {
    method: "POST",
    idempotent: true,
    body: JSON.stringify(input),
  });
export async function payForPackage(enrollmentId: string): Promise<void> {
  const order = await api<{ id: string }>("/payments/orders", {
    method: "POST",
    idempotent: true,
    body: JSON.stringify({ enrollment_id: enrollmentId }),
  });
  await api(`/payments/orders/${order.id}/sandbox-capture`, {
    method: "POST",
    idempotent: true,
    body: "{}",
  });
}
export const listPackages = () =>
  api<{ data: PackageEnrollment[] }>("/package-enrollments");
