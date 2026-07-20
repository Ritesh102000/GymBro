import {
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { OtpPurpose } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '@common/config/app-config';
import { AuditService } from '@common/audit/audit.service';
import { PrismaService } from '@database/prisma.service';
import type { AuthSessionResponse } from '../auth.types';
import type { OtpStartDto, OtpVerifyDto } from '../dto/auth.dto';
import { SessionService } from './session.service';

export interface ChallengeAccepted {
  accepted: true;
  challenge_id: string;
  expires_in: number;
  resend_after: number;
  message: 'If the account is eligible, instructions have been sent.';
}

@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async start(input: OtpStartDto): Promise<ChallengeAccepted> {
    const purpose =
      input.purpose === 'sign_in' ? OtpPurpose.SIGN_IN : OtpPurpose.EMAIL_VERIFICATION;
    return this.createChallenge(input.identifier, purpose);
  }

  async verify(input: OtpVerifyDto): Promise<AuthSessionResponse> {
    const challenge = await this.consume(input.challenge_id, input.code, [
      OtpPurpose.SIGN_IN,
      OtpPurpose.EMAIL_VERIFICATION,
    ]);
    if (!challenge.userId) {
      throw new UnauthorizedException({ code: 'INVALID_CHALLENGE', message: 'Invalid challenge' });
    }
    if (challenge.purpose === OtpPurpose.EMAIL_VERIFICATION) {
      await this.prisma.user.update({
        where: { id: challenge.userId },
        data: { emailVerifiedAt: new Date(), status: 'ACTIVE' },
      });
    }
    return this.sessions.issue(challenge.userId, undefined, true);
  }

  async createChallenge(identifier: string, purpose: OtpPurpose): Promise<ChallengeAccepted> {
    const identifierHash = this.hash(identifier);
    const now = new Date();
    const recent = await this.prisma.otpChallenge.findMany({
      where: {
        identifierHash,
        purpose,
        createdAt: { gte: new Date(now.getTime() - 15 * 60 * 1000) },
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (recent.length >= 5) {
      throw new HttpException(
        { code: 'OTP_RATE_LIMITED', message: 'Try again later' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (recent[0] && recent[0].resendAvailableAt > now && !recent[0].consumedAt) {
      throw new HttpException(
        { code: 'OTP_RESEND_WAIT', message: 'Try again later' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const user = await this.prisma.user.findUnique({ where: { emailNormalized: identifier } });
    const code = this.config.OTP_TEST_CODE ?? String(Math.floor(100_000 + Math.random() * 900_000));
    const challenge = await this.prisma.otpChallenge.create({
      data: {
        userId: user?.id,
        identifierHash,
        codeHash: this.hash(code),
        purpose,
        expiresAt: new Date(now.getTime() + this.config.OTP_TTL_SECONDS * 1000),
        resendAvailableAt: new Date(now.getTime() + 60_000),
      },
    });
    await this.audit.write({
      actorId: user?.id,
      actorType: user ? 'USER' : 'ANONYMOUS',
      action: 'otp.started',
      resourceType: 'otp_challenge',
      resourceId: challenge.id,
      outcome: 'SUCCESS',
      metadata: { purpose },
    });
    return {
      accepted: true,
      challenge_id: challenge.id,
      expires_in: this.config.OTP_TTL_SECONDS,
      resend_after: 60,
      message: 'If the account is eligible, instructions have been sent.',
    };
  }

  async consume(
    challengeId: string,
    code: string,
    allowed: OtpPurpose[],
  ): Promise<{ userId: string | null; purpose: OtpPurpose }> {
    const challenge = await this.prisma.otpChallenge.findUnique({ where: { id: challengeId } });
    if (!challenge || challenge.deletedAt || !allowed.includes(challenge.purpose)) {
      throw new UnauthorizedException({ code: 'INVALID_CHALLENGE', message: 'Invalid challenge' });
    }
    if (challenge.consumedAt) {
      throw new ConflictException({
        code: 'CHALLENGE_REPLAYED',
        message: 'Challenge was already used',
      });
    }
    if (challenge.expiresAt <= new Date()) {
      throw new UnauthorizedException({ code: 'CHALLENGE_EXPIRED', message: 'Challenge expired' });
    }
    if (challenge.attempts >= challenge.maximumAttempts) {
      throw new HttpException(
        { code: 'CHALLENGE_LOCKED', message: 'Challenge is locked' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (!this.hashMatches(code, challenge.codeHash)) {
      await this.prisma.otpChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException({ code: 'INVALID_CHALLENGE', message: 'Invalid challenge' });
    }
    const consumed = await this.prisma.otpChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1) {
      throw new ConflictException({
        code: 'CHALLENGE_REPLAYED',
        message: 'Challenge was already used',
      });
    }
    return { userId: challenge.userId, purpose: challenge.purpose };
  }

  private hash(value: string): string {
    return createHmac('sha256', this.config.JWT_SECRET).update(value).digest('hex');
  }

  private hashMatches(value: string, expected: string): boolean {
    return timingSafeEqual(Buffer.from(this.hash(value), 'hex'), Buffer.from(expected, 'hex'));
  }
}
