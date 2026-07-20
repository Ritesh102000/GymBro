export type ClientUser = {
  id: string;
  email?: string;
  roles: string[];
  profile?: { display_name?: string };
};

export function userFromSession(payload: unknown): ClientUser | null {
  if (!payload || typeof payload !== "object") return null;

  const user = (payload as { user?: unknown }).user;
  if (!user || typeof user !== "object") return null;

  const candidate = user as Record<string, unknown>;
  if (typeof candidate.id !== "string" || !Array.isArray(candidate.roles)) {
    return null;
  }
  if (!candidate.roles.every((role) => typeof role === "string")) return null;

  return candidate as ClientUser;
}
