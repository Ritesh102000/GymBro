import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { deleteSecure, readSecure, saveSecure } from './storage';

export type ApiError = {
  code?: string;
  message?: string;
  error?: { code?: string; message?: string };
};
type StoredSession = {
  access_token: string;
  refresh_token: string;
  user: { id: string; roles: string[] };
};
type ApiInit = RequestInit & { idempotent?: boolean; skipRefresh?: boolean };

const fallback =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:3000/api/v1'
    : 'http://127.0.0.1:3000/api/v1';
export const apiBase = process.env.EXPO_PUBLIC_API_URL ?? fallback;
let refreshInFlight: Promise<StoredSession | null> | null = null;

async function storedSession(): Promise<StoredSession | null> {
  const raw = await readSecure('session');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    await deleteSecure('session');
    return null;
  }
}

async function refreshSession(session: StoredSession): Promise<StoredSession | null> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${apiBase}/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': Crypto.randomUUID(),
      },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    })
      .then(async (response) => {
        if (!response.ok) {
          await deleteSecure('session');
          return null;
        }
        const replacement = (await response.json()) as StoredSession;
        await saveSecure('session', JSON.stringify(replacement));
        return replacement;
      })
      .catch(async () => {
        await deleteSecure('session');
        return null;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  const session = await storedSession();
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`);
  if (init.idempotent && !headers.has('Idempotency-Key'))
    headers.set('Idempotency-Key', Crypto.randomUUID());
  const { idempotent: _idempotent, skipRefresh, ...requestInit } = init;
  void _idempotent;
  let response = await fetch(`${apiBase}${path}`, { ...requestInit, headers });
  if (response.status === 401 && session?.refresh_token && !skipRefresh && path !== '/auth/refresh') {
    const replacement = await refreshSession(session);
    if (replacement) {
      headers.set('Authorization', `Bearer ${replacement.access_token}`);
      response = await fetch(`${apiBase}${path}`, { ...requestInit, headers });
    }
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({
      code: 'NETWORK_ERROR',
      message: 'Request failed',
    }))) as ApiError;
    throw new Error(body.error?.message ?? body.message ?? body.error?.code ?? body.code ?? 'Request failed');
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function persistSession(session: unknown): Promise<void> {
  await saveSecure('session', JSON.stringify(session));
}
