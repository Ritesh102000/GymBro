import { NextResponse } from "next/server";
import { backendRequest, sessionCookie } from "@/lib/backend";

export async function POST(request: Request) {
  const idempotencyKey =
    request.headers.get("Idempotency-Key") ?? crypto.randomUUID();
  const response = await backendRequest("/api/v1/auth/register", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(await request.json()),
  });
  const body = (await response.json()) as Record<string, unknown>;
  if (!response.ok) return NextResponse.json(body, { status: response.status });
  const result = NextResponse.json({ user: body.user }, { status: 201 });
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
