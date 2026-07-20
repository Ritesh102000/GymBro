import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { APP_CONFIG, type AppConfig } from '@common/config/app-config';
import type { AuthPrincipal } from '../auth.types';

interface AccessClaims extends JWTPayload {
  sid: string;
  roles: string[];
  permissions: string[];
  mfa_at?: string;
  purpose: 'access';
}

@Injectable()
export class TokenService {
  private readonly key: Uint8Array;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.key = new TextEncoder().encode(config.JWT_SECRET);
  }

  async signAccess(principal: AuthPrincipal): Promise<string> {
    return new SignJWT({
      sid: principal.sessionId,
      roles: principal.roles,
      permissions: principal.permissions,
      mfa_at: principal.mfaAt,
      purpose: 'access',
    } satisfies Omit<AccessClaims, keyof JWTPayload>)
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(principal.userId)
      .setIssuer(this.config.JWT_ISSUER)
      .setAudience(this.config.JWT_AUDIENCE)
      .setIssuedAt()
      .setJti(crypto.randomUUID())
      .setExpirationTime(`${this.config.ACCESS_TOKEN_TTL_SECONDS}s`)
      .sign(this.key);
  }

  async verifyAccess(token: string): Promise<AuthPrincipal> {
    try {
      const result = await jwtVerify(token, this.key, {
        issuer: this.config.JWT_ISSUER,
        audience: this.config.JWT_AUDIENCE,
        algorithms: ['HS256'],
      });
      const claims = result.payload;
      if (
        claims.purpose !== 'access' ||
        !claims.sub ||
        typeof claims.sid !== 'string' ||
        !Array.isArray(claims.roles) ||
        !Array.isArray(claims.permissions)
      ) {
        throw new Error('invalid access claims');
      }
      return {
        userId: claims.sub,
        sessionId: claims.sid,
        roles: claims.roles.filter((value): value is string => typeof value === 'string'),
        permissions: claims.permissions.filter(
          (value): value is string => typeof value === 'string',
        ),
        ...(typeof claims.mfa_at === 'string' ? { mfaAt: claims.mfa_at } : {}),
      };
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_ACCESS_TOKEN',
        message: 'Invalid access token',
      });
    }
  }

  async signRecovery(userId: string, challengeId: string): Promise<string> {
    return new SignJWT({ purpose: 'account_recovery', challenge_id: challengeId })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(userId)
      .setIssuer(this.config.JWT_ISSUER)
      .setAudience(this.config.JWT_AUDIENCE)
      .setIssuedAt()
      .setJti(crypto.randomUUID())
      .setExpirationTime('10m')
      .sign(this.key);
  }

  async verifyRecovery(token: string): Promise<{ userId: string; challengeId: string }> {
    try {
      const result = await jwtVerify(token, this.key, {
        issuer: this.config.JWT_ISSUER,
        audience: this.config.JWT_AUDIENCE,
        algorithms: ['HS256'],
      });
      if (
        result.payload.purpose !== 'account_recovery' ||
        !result.payload.sub ||
        typeof result.payload.challenge_id !== 'string'
      ) {
        throw new Error('invalid recovery claims');
      }
      return { userId: result.payload.sub, challengeId: result.payload.challenge_id };
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_RESET_TOKEN',
        message: 'Invalid reset token',
      });
    }
  }
}
