import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PackageSchedule } from "@/components/package-schedule";
import { backendRequest } from "@/lib/backend";
import { currentUser } from "@/lib/session";

export default async function BookingsPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  const response = await backendRequest("/api/v1/package-enrollments");
  const body = response.ok
    ? ((await response.json()) as {
        data: Parameters<typeof PackageSchedule>[0]["enrollments"];
      })
    : { data: [] };
  return (
    <AppShell>
      <PackageSchedule enrollments={body.data} />
    </AppShell>
  );
}
