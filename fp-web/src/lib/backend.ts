import { cookies } from "next/headers";

const backendUrl = process.env.BACKEND_API_URL ?? "http://127.0.0.1:3000";

export async function backendRequest(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const jar = await cookies();
  const access = jar.get("fp_access")?.value;
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (access) headers.set("Authorization", `Bearer ${access}`);
  return fetch(`${backendUrl}${path}`, { ...init, headers, cache: "no-store" });
}

export const sessionCookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
