import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ScheduleChangeManager } from "@/components/schedule-change-manager";
import { currentUser } from "@/lib/session";

export default async function BookingTimingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await currentUser())) redirect("/login");
  const { id } = await params;
  return (
    <AppShell>
      <ScheduleChangeManager bookingId={id} />
    </AppShell>
  );
}
