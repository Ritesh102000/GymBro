import type { Request } from 'express';

export interface AuthPrincipal {
  userId: string;
  sessionId: string;
  roles: string[];
  permissions: string[];
  mfaAt?: string;
}

export type AuthenticatedRequest = Request & { auth: AuthPrincipal };

export interface UserProjection {
  id: string;
  roles: string[];
  status: string;
  profile: {
    display_name: string;
    timezone: string;
    locale: string;
    fitness_level: string | null;
    goals: string[];
  };
  preferences: {
    push_enabled: boolean;
    email_enabled: boolean;
    measurement_system: string;
  };
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface AuthSessionResponse {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: UserProjection;
}
