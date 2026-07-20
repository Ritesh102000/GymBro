import { NextResponse } from "next/server";
import { backendRequest, sessionCookie } from "@/lib/backend";

export async function POST(request: Request) {
  const response = await backendRequest("/api/v1/auth/otp/verify", {
    method: "POST",
    headers: {
      "Idempotency-Key":
        request.headers.get("Idempotency-Key") ?? crypto.randomUUID(),
    },
    body: JSON.stringify(await request.json()),
  });
  const body = (await response.json()) as Record<string, unknown>;
  if (!response.ok) return NextResponse.json(body, { status: response.status });
  const result = NextResponse.json({ user: body.user });
  result.cookies.set("fp_access", String(body.access_token), {
    ...sessionCookie,
    maxAge: 900,
  });
  result.cookies.set("fp_refresh", String(body.refresh_token), {
    ...sessionCookie,
    maxAge: 2_592_000,
  });
  return result;
}
