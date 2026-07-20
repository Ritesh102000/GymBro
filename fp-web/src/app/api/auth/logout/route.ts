import { NextResponse } from "next/server";
import { backendRequest } from "@/lib/backend";

export async function POST() {
  await backendRequest("/api/v1/auth/logout", {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ all_sessions: false }),
  });
  const response = NextResponse.json({ ok: true });
  response.cookies.delete("fp_access");
  response.cookies.delete("fp_refresh");
  return response;
}
