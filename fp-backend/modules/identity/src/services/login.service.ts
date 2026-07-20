import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { IdentityProvider } from '@prisma/client';
import { AuditService } from '@common/audit/audit.service';
import type { AuthSessionResponse } from '../auth.types';
import type { LoginDto } from '../dto/auth.dto';
import { canAuthenticate } from '../entities/account';
import {
  IDENTITY_PROVIDER_ADAPTER,
  type IdentityProviderAdapter,
} from '../providers/identity-provider.adapter';
import { SessionService } from './session.service';
import { IdentityRepository } from '../repositories/identity.repository';

@Injectable()
export class LoginService {
  constructor(
    @Inject(IDENTITY_PROVIDER_ADAPTER) private readonly provider: IdentityProviderAdapter,
    private readonly identities: IdentityRepository,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
  ) {}

  async login(input: LoginDto): Promise<AuthSessionResponse> {
    const providerIdentity = await this.provider.authenticate(input.email, input.password);
    const identity = await this.identities.findByProviderSubject(
      process.env.IDENTITY_PROVIDER === 'cognito'
        ? IdentityProvider.COGNITO
        : IdentityProvider.FAKE,
      providerIdentity.subject,
    );
    if (
      !identity ||
      identity.deletedAt ||
      !canAuthenticate(identity.user.status, identity.user.deletedAt)
    ) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid credentials',
      });
    }
    await this.identities.recordAuthentication(identity.userId);
    await this.audit.write({
      actorId: identity.userId,
      actorType: 'USER',
      action: 'session.login',
      resourceType: 'user',
      resourceId: identity.userId,
      outcome: 'SUCCESS',
    });
    return this.sessions.issue(identity.userId, input.device_name);
  }
}
