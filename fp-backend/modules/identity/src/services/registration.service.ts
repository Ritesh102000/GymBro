import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { AccountStatus, ConsentType, IdentityProvider, Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { AuditService } from '@common/audit/audit.service';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { OutboxService } from '@events/outbox/outbox.service';
import type { AuthSessionResponse } from '../auth.types';
import type { RegistrationDto } from '../dto/auth.dto';
import {
  IDENTITY_PROVIDER_ADAPTER,
  type IdentityProviderAdapter,
} from '../providers/identity-provider.adapter';
import { SessionService } from './session.service';

@Injectable()
export class RegistrationService {
  constructor(
    @Inject(IDENTITY_PROVIDER_ADAPTER) private readonly provider: IdentityProviderAdapter,
    private readonly idempotency: IdempotencyService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  async register(input: RegistrationDto, idempotencyKey: string): Promise<AuthSessionResponse> {
    const actorKey = `preauth:${createHash('sha256').update(input.email).digest('hex')}`;
    try {
      const result = await this.idempotency.execute({
        actorId: actorKey,
        scope: 'identity',
        operation: 'register',
        key: idempotencyKey,
        payload: input,
        execute: async (transaction) => {
          const providerIdentity = await this.provider.signUp(input.email, input.password);
          const clientRole = await transaction.role.findUniqueOrThrow({ where: { key: 'client' } });
          const now = new Date();
          const user = await transaction.user.create({
            data: {
              emailNormalized: input.email,
              status: providerIdentity.verified ? AccountStatus.ACTIVE : AccountStatus.PENDING,
              emailVerifiedAt: providerIdentity.verified ? now : undefined,
              identities: {
                create: {
                  provider:
                    process.env.IDENTITY_PROVIDER === 'cognito'
                      ? IdentityProvider.COGNITO
                      : IdentityProvider.FAKE,
                  subject: providerIdentity.subject,
                },
              },
              roles: { create: { roleId: clientRole.id } },
              profile: {
                create: {
                  displayName: input.display_name,
                  timezone: input.timezone ?? 'Asia/Kolkata',
                  locale: input.locale ?? 'en-IN',
                },
              },
              preference: { create: {} },
              consents: {
                create: [
                  {
                    type: ConsentType.TERMS_OF_SERVICE,
                    policyVersion: input.terms_version,
                    granted: true,
                    source: 'registration',
                    occurredAt: now,
                  },
                  {
                    type: ConsentType.PRIVACY_POLICY,
                    policyVersion: input.privacy_version,
                    granted: true,
                    source: 'registration',
                    occurredAt: now,
                  },
                ],
              },
            },
          });
          await this.audit.write(
            {
              actorId: user.id,
              actorType: 'USER',
              action: 'user.registered',
              resourceType: 'user',
              resourceId: user.id,
              outcome: 'SUCCESS',
            },
            transaction,
          );
          await this.outbox.enqueue(transaction, {
            eventId: randomUUID(),
            eventType: 'user.registered',
            schemaVersion: 1,
            aggregateType: 'user',
            aggregateId: user.id,
            aggregateVersion: 1,
            occurredAt: now,
            producer: 'fp-backend',
            payload: {
              user_id: user.id,
              initial_role: 'client',
              account_status: providerIdentity.verified ? 'active' : 'pending_verification',
            },
          });
          return { userId: user.id };
        },
      });
      return this.sessions.issue(result.value.userId);
    } catch (error) {
      if (
        (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') ||
        (error instanceof Error && error.message === 'PROVIDER_SUBJECT_EXISTS')
      ) {
        throw new ConflictException({
          code: 'ACCOUNT_CONFLICT',
          message: 'Account cannot be registered',
        });
      }
      throw error;
    }
  }
}
