import { backendRequest } from "./backend";

export type WebUser = {
  id: string;
  email?: string;
  roles: string[];
  profile?: { display_name?: string };
};

export async function currentUser(): Promise<WebUser | null> {
  const response = await backendRequest("/api/v1/users/me");
  if (!response.ok) return null;
  return response.json() as Promise<WebUser>;
}
