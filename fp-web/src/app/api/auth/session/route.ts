import { NextResponse } from "next/server";
import { backendRequest } from "@/lib/backend";

export async function GET() {
  const response = await backendRequest("/api/v1/users/me");
  const body = await response.json().catch(() => ({ authenticated: false }));
  if (!response.ok)
    return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({ authenticated: true, user: body });
}
