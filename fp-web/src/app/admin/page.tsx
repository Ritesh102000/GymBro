import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { AdminConsole } from "@/components/admin-console";
import { currentUser } from "@/lib/session";

export default async function AdminPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!user.roles.includes("admin")) redirect("/");
  return (
    <AppShell>
      <AdminConsole email={user.email ?? "demo.admin@example.invalid"} />
    </AppShell>
  );
}
