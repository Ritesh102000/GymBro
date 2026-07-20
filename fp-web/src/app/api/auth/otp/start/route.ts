import { NextResponse } from "next/server";
import { backendRequest } from "@/lib/backend";

export async function POST(request: Request) {
  const response = await backendRequest("/api/v1/auth/otp/start", {
    method: "POST",
    headers: {
      "Idempotency-Key":
        request.headers.get("Idempotency-Key") ?? crypto.randomUUID(),
    },
    body: JSON.stringify(await request.json()),
  });
  return new NextResponse(await response.text(), {
    status: response.status,
    headers: { "Content-Type": "application/json" },
  });
}
