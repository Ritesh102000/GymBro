import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { OtpPurpose } from '@prisma/client';
import { AuditService } from '@common/audit/audit.service';
import { PrismaService } from '@database/prisma.service';
import type { AuthSessionResponse } from '../auth.types';
import type { OtpVerifyDto, RecoveryStartDto } from '../dto/auth.dto';
import {
  IDENTITY_PROVIDER_ADAPTER,
  type IdentityProviderAdapter,
} from '../providers/identity-provider.adapter';
import { OtpService, type ChallengeAccepted } from './otp.service';
import { SessionService } from './session.service';
import { TokenService } from './token.service';

@Injectable()
export class RecoveryService {
  constructor(
    @Inject(IDENTITY_PROVIDER_ADAPTER) private readonly provider: IdentityProviderAdapter,
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
  ) {}

  async start(input: RecoveryStartDto): Promise<ChallengeAccepted> {
    const acknowledgement = await this.otp.createChallenge(
      input.identifier,
      OtpPurpose.PASSWORD_RECOVERY,
    );
    try {
      await this.provider.startRecovery(input.identifier);
    } catch {
      // Provider errors are intentionally collapsed to preserve account enumeration safety.
    }
    return acknowledgement;
  }

  async verify(input: OtpVerifyDto): Promise<{ reset_token: string; expires_in: 600 }> {
    const challenge = await this.otp.consume(input.challenge_id, input.code, [
      OtpPurpose.PASSWORD_RECOVERY,
    ]);
    if (!challenge.userId) {
      throw new UnauthorizedException({ code: 'INVALID_CHALLENGE', message: 'Invalid challenge' });
    }
    return {
      reset_token: await this.tokens.signRecovery(challenge.userId, input.challenge_id),
      expires_in: 600,
    };
  }

  async reset(resetToken: string, newPassword: string): Promise<AuthSessionResponse> {
    const claims = await this.tokens.verifyRecovery(resetToken);
    const challenge = await this.prisma.otpChallenge.findUnique({
      where: { id: claims.challengeId },
    });
    const user = await this.prisma.user.findUnique({ where: { id: claims.userId } });
    if (!challenge?.consumedAt || !user?.emailNormalized || user.deletedAt) {
      throw new UnauthorizedException({
        code: 'INVALID_RESET_TOKEN',
        message: 'Invalid reset token',
      });
    }
    await this.provider.resetPassword(user.emailNormalized, newPassword);
    await this.sessions.revokeAllForUser(user.id, 'ACCOUNT_RECOVERY');
    await this.audit.write({
      actorId: user.id,
      actorType: 'USER',
      action: 'account.recovered',
      resourceType: 'user',
      resourceId: user.id,
      outcome: 'SUCCESS',
    });
    return this.sessions.issue(user.id);
  }
}
