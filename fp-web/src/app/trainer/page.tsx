import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { TrainerWorkspace } from "@/components/trainer-workspace";
import { currentUser } from "@/lib/session";

export default async function TrainerDashboard() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!user.roles.includes("trainer")) redirect("/");
  return (
    <AppShell>
      <TrainerWorkspace name={user.profile?.display_name ?? "Trainer"} />
    </AppShell>
  );
}
