import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { AccountStatus, Prisma } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '@common/config/app-config';
import { AuditService } from '@common/audit/audit.service';
import { PrismaService } from '@database/prisma.service';
import type { AuthPrincipal, AuthSessionResponse } from '../auth.types';
import { projectUser, userProjectionInclude } from '../user-projection';
import { TokenService } from './token.service';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

type RefreshRotation =
  | { kind: 'invalid' }
  | { kind: 'replay'; userId: string }
  | { kind: 'ok'; userId: string; sessionId: string; mfaAt: Date | null };

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async issue(userId: string, deviceName?: string, mfa = false): Promise<AuthSessionResponse> {
    const rawRefresh = randomBytes(48).toString('base64url');
    const familyId = randomUUID();
    const expiresAt = new Date(Date.now() + this.config.REFRESH_TOKEN_TTL_SECONDS * 1000);
    const session = await this.prisma.session.create({
      data: {
        userId,
        familyId,
        deviceName,
        expiresAt,
        mfaAt: mfa ? new Date() : undefined,
        refreshTokens: {
          create: { familyId, tokenHash: hashToken(rawRefresh), expiresAt },
        },
      },
    });
    return this.buildResponse(userId, session.id, rawRefresh, session.mfaAt);
  }

  async refresh(rawRefresh: string): Promise<AuthSessionResponse> {
    const replacement = randomBytes(48).toString('base64url');
    const rotate = (): Promise<RefreshRotation> =>
      this.prisma.$transaction(
        async (transaction) => {
          const token = await transaction.refreshToken.findUnique({
            where: { tokenHash: hashToken(rawRefresh) },
            include: { session: true },
          });
          if (!token || token.expiresAt <= new Date() || token.session.expiresAt <= new Date()) {
            return { kind: 'invalid' as const };
          }
          if (token.usedAt || token.revokedAt || token.session.revokedAt) {
            const now = new Date();
            await transaction.refreshToken.updateMany({
              where: { familyId: token.familyId, revokedAt: null },
              data: { revokedAt: now },
            });
            await transaction.session.updateMany({
              where: { familyId: token.familyId, revokedAt: null },
              data: { revokedAt: now, revokeReason: 'REFRESH_REPLAY' },
            });
            return { kind: 'replay' as const, userId: token.session.userId };
          }
          const claimed = await transaction.refreshToken.updateMany({
            where: { id: token.id, usedAt: null, revokedAt: null },
            data: { usedAt: new Date() },
          });
          if (claimed.count !== 1) {
            await transaction.session.updateMany({
              where: { familyId: token.familyId, revokedAt: null },
              data: { revokedAt: new Date(), revokeReason: 'CONCURRENT_REFRESH_REPLAY' },
            });
            return { kind: 'replay' as const, userId: token.session.userId };
          }
          await transaction.refreshToken.create({
            data: {
              sessionId: token.sessionId,
              familyId: token.familyId,
              parentTokenId: token.id,
              tokenHash: hashToken(replacement),
              expiresAt: token.expiresAt,
            },
          });
          return {
            kind: 'ok' as const,
            userId: token.session.userId,
            sessionId: token.sessionId,
            mfaAt: token.session.mfaAt,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    let result: Awaited<ReturnType<typeof rotate>>;
    try {
      result = await rotate();
    } catch (error) {
      // PostgreSQL may abort one Serializable transaction during concurrent
      // refresh. Retry once so it observes the token as used and follows the
      // normal replay-revocation path instead of leaking an internal error.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034')
        throw error;
      result = await rotate();
    }
    if (result.kind !== 'ok') {
      await this.audit.write({
        actorId: result.kind === 'replay' ? result.userId : undefined,
        actorType: result.kind === 'replay' ? 'USER' : 'ANONYMOUS',
        action: result.kind === 'replay' ? 'session.refresh_replay' : 'session.refresh_invalid',
        resourceType: 'session',
        outcome: 'DENIED',
      });
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid refresh token',
      });
    }
    return this.buildResponse(result.userId, result.sessionId, replacement, result.mfaAt);
  }

  async revoke(
    principal: AuthPrincipal,
    allSessions: boolean,
    reason = 'USER_LOGOUT',
  ): Promise<void> {
    const now = new Date();
    const where = allSessions
      ? { userId: principal.userId }
      : { id: principal.sessionId, userId: principal.userId };
    await this.prisma.$transaction(async (transaction) => {
      const sessions = await transaction.session.findMany({ where, select: { id: true } });
      await transaction.session.updateMany({
        where,
        data: { revokedAt: now, revokeReason: reason },
      });
      await transaction.refreshToken.updateMany({
        where: { sessionId: { in: sessions.map((session) => session.id) }, revokedAt: null },
        data: { revokedAt: now },
      });
    });
    await this.audit.write({
      actorId: principal.userId,
      actorType: 'USER',
      action: allSessions ? 'session.logout_all' : 'session.logout',
      resourceType: 'session',
      resourceId: principal.sessionId,
      outcome: 'SUCCESS',
    });
  }

  async revokeAllForUser(userId: string, reason: string): Promise<void> {
    const sessions = await this.prisma.session.findMany({
      where: { userId },
      select: { id: true },
    });
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.session.updateMany({
        where: { userId },
        data: { revokedAt: now, revokeReason: reason },
      }),
      this.prisma.refreshToken.updateMany({
        where: { sessionId: { in: sessions.map((session) => session.id) } },
        data: { revokedAt: now },
      }),
    ]);
  }

  private async buildResponse(
    userId: string,
    sessionId: string,
    refreshToken: string,
    mfaAt: Date | null,
  ): Promise<AuthSessionResponse> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        ...userProjectionInclude,
        roles: {
          where: { deletedAt: null },
          include: { role: { include: { permissions: { include: { permission: true } } } } },
        },
      },
    });
    if (
      user.status === AccountStatus.DISABLED ||
      user.status === AccountStatus.DELETED ||
      user.deletedAt
    ) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Account is unavailable',
      });
    }
    const roles = user.roles.map((membership) => membership.role.key);
    const permissions = [
      ...new Set(
        user.roles.flatMap((membership) =>
          membership.role.permissions
            .filter(
              (assignment) =>
                assignment.deletedAt === null && assignment.permission.deletedAt === null,
            )
            .map((assignment) => assignment.permission.key),
        ),
      ),
    ];
    const accessToken = await this.tokens.signAccess({
      userId,
      sessionId,
      roles,
      permissions,
      ...(mfaAt ? { mfaAt: mfaAt.toISOString() } : {}),
    });
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'Bearer',
      expires_in: this.config.ACCESS_TOKEN_TTL_SECONDS,
      user: projectUser(user),
    };
  }
}
