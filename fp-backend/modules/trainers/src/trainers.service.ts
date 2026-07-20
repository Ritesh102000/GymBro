import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EvidenceType, TrainerVerificationStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '@common/audit/audit.service';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { OutboxService } from '@events/outbox/outbox.service';
import { PrismaService } from '@database/prisma.service';
import { assertTrainerTransition } from '@verification/trainer-state-machine';
import type { TrainerApplicationDto, TrainerUpdateDto } from './dto/trainer.dto';
import { projectTrainer, trainerProjectionInclude } from './trainer-projection';

const evidenceTypes: Record<string, EvidenceType> = {
  certification: EvidenceType.CERTIFICATION,
  identity: EvidenceType.IDENTITY,
  experience: EvidenceType.EXPERIENCE,
};

@Injectable()
export class TrainersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  async apply(userId: string, input: TrainerApplicationDto, key: string): Promise<object> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'trainers',
      operation: 'apply',
      key,
      payload: input,
      execute: async (transaction) => {
        const existing = await transaction.trainerProfile.findUnique({ where: { userId } });
        if (existing) {
          throw new ConflictException({
            code: 'TRAINER_APPLICATION_EXISTS',
            message: 'Trainer application already exists',
          });
        }
        const now = new Date();
        assertTrainerTransition(
          TrainerVerificationStatus.DRAFT,
          TrainerVerificationStatus.SUBMITTED,
        );
        const profile = await transaction.trainerProfile.create({
          data: {
            userId,
            status: TrainerVerificationStatus.SUBMITTED,
            bio: input.bio,
            yearsExperience: input.years_experience,
            specializations: input.specializations,
            languages: input.languages,
            submittedAt: now,
            evidence: {
              create: input.evidence.map((item) => ({
                type: evidenceTypes[item.kind]!,
                displayName: item.kind,
                reference: item.reference_id,
              })),
            },
          },
          include: trainerProjectionInclude,
        });
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'trainer.applied',
            resourceType: 'trainer_profile',
            resourceId: profile.id,
            outcome: 'SUCCESS',
          },
          transaction,
        );
        await this.outbox.enqueue(transaction, {
          eventId: randomUUID(),
          eventType: 'trainer.applied',
          schemaVersion: 1,
          aggregateType: 'trainer_application',
          aggregateId: profile.id,
          aggregateVersion: 1,
          occurredAt: now,
          producer: 'fp-backend',
          payload: {
            application_id: profile.id,
            user_id: userId,
            status: 'submitted',
            evidence_count: input.evidence.length,
          },
        });
        return projectTrainer(profile);
      },
    });
    return result.value;
  }

  async current(userId: string): Promise<object> {
    const profile = await this.prisma.trainerProfile.findFirst({
      where: { userId, deletedAt: null },
      include: trainerProjectionInclude,
    });
    if (!profile)
      throw new NotFoundException({
        code: 'TRAINER_NOT_FOUND',
        message: 'Trainer profile not found',
      });
    return projectTrainer(profile);
  }

  async update(userId: string, input: TrainerUpdateDto, key: string): Promise<object> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'trainers',
      operation: 'update_current',
      key,
      payload: input,
      execute: async (transaction) => {
        const profile = await transaction.trainerProfile.update({
          where: { userId },
          data: {
            bio: input.bio,
            yearsExperience: input.years_experience,
            specializations: input.specializations,
            languages: input.languages,
          },
          include: trainerProjectionInclude,
        });
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'trainer.profile_updated',
            resourceType: 'trainer_profile',
            resourceId: profile.id,
            outcome: 'SUCCESS',
          },
          transaction,
        );
        return projectTrainer(profile);
      },
    });
    return result.value;
  }
}
