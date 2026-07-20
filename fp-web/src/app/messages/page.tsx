import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { MessagesClient } from "@/components/messages-client";
import { currentUser } from "@/lib/session";

export default async function MessagesPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return (
    <AppShell>
      <MessagesClient userId={user.id} />
    </AppShell>
  );
}
