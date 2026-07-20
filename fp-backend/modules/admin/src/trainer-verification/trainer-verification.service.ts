import { Injectable, NotFoundException } from '@nestjs/common';
import { DecisionType, TrainerVerificationStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '@common/audit/audit.service';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { PrismaService } from '@database/prisma.service';
import { OutboxService } from '@events/outbox/outbox.service';
import type { TrainerDecisionDto } from '@trainers/dto/trainer.dto';
import { projectTrainer, trainerProjectionInclude } from '@trainers/trainer-projection';
import { assertTrainerTransition } from '@verification/trainer-state-machine';

@Injectable()
export class TrainerVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  async list(status?: string): Promise<object> {
    const allowed = new Map<string, TrainerVerificationStatus>([
      ['submitted', TrainerVerificationStatus.SUBMITTED],
      ['under_review', TrainerVerificationStatus.UNDER_REVIEW],
      ['approved', TrainerVerificationStatus.APPROVED],
      ['rejected', TrainerVerificationStatus.REJECTED],
      ['appeal_pending', TrainerVerificationStatus.APPEALED],
    ]);
    const selected = status ? allowed.get(status) : undefined;
    const rows = await this.prisma.trainerProfile.findMany({
      where: {
        ...(selected
          ? { status: selected }
          : {
              status: {
                in: [
                  TrainerVerificationStatus.SUBMITTED,
                  TrainerVerificationStatus.UNDER_REVIEW,
                  TrainerVerificationStatus.APPEALED,
                ],
              },
            }),
        deletedAt: null,
      },
      include: trainerProjectionInclude,
      orderBy: { submittedAt: 'asc' },
      take: 100,
    });
    return { data: rows.map((row) => projectTrainer(row)) };
  }

  async get(applicationId: string): Promise<object> {
    const profile = await this.prisma.trainerProfile.findFirst({
      where: { id: applicationId, deletedAt: null },
      include: trainerProjectionInclude,
    });
    if (!profile) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Trainer application not found',
      });
    }
    return projectTrainer(profile);
  }

  async decide(
    administratorId: string,
    applicationId: string,
    input: TrainerDecisionDto,
    key: string,
  ): Promise<object> {
    const result = await this.idempotency.execute({
      actorId: administratorId,
      scope: 'trainer_verification',
      operation: applicationId,
      key,
      payload: input,
      execute: async (transaction) => {
        const application = await transaction.trainerProfile.findFirst({
          where: { id: applicationId, deletedAt: null },
        });
        if (!application) {
          throw new NotFoundException({
            code: 'APPLICATION_NOT_FOUND',
            message: 'Trainer application not found',
          });
        }
        const next =
          input.decision === 'approve'
            ? TrainerVerificationStatus.APPROVED
            : TrainerVerificationStatus.REJECTED;
        assertTrainerTransition(application.status, next);
        const now = new Date();
        const trainerRole = await transaction.role.findUniqueOrThrow({ where: { key: 'trainer' } });
        await transaction.verificationDecision.create({
          data: {
            trainerProfileId: application.id,
            administratorId,
            decision: input.decision === 'approve' ? DecisionType.APPROVED : DecisionType.REJECTED,
            reasonCode: input.reason_code,
            notes: input.reason,
            decidedAt: now,
          },
        });
        if (next === TrainerVerificationStatus.APPROVED) {
          await transaction.userRole.upsert({
            where: { userId_roleId: { userId: application.userId, roleId: trainerRole.id } },
            create: {
              userId: application.userId,
              roleId: trainerRole.id,
              grantedBy: administratorId,
            },
            update: { deletedAt: null, grantedBy: administratorId },
          });
          await transaction.trainerBadge.upsert({
            where: { trainerProfileId_key: { trainerProfileId: application.id, key: 'verified' } },
            create: { trainerProfileId: application.id, key: 'verified', grantedAt: now },
            update: { revokedAt: null, deletedAt: null, grantedAt: now },
          });
        }
        const updated = await transaction.trainerProfile.update({
          where: { id: application.id },
          data: {
            status: next,
            verifiedAt: next === TrainerVerificationStatus.APPROVED ? now : null,
          },
          include: trainerProjectionInclude,
        });
        await this.audit.write(
          {
            actorId: administratorId,
            actorType: 'ADMIN',
            action: input.decision === 'approve' ? 'trainer.approved' : 'trainer.rejected',
            resourceType: 'trainer_profile',
            resourceId: application.id,
            outcome: 'SUCCESS',
            metadata: { reason_code: input.reason_code },
          },
          transaction,
        );
        await this.outbox.enqueue(transaction, {
          eventId: randomUUID(),
          eventType: 'trainer.verified',
          schemaVersion: 1,
          aggregateType: 'trainer_application',
          aggregateId: application.id,
          aggregateVersion: 2,
          occurredAt: now,
          producer: 'fp-backend',
          payload: {
            application_id: application.id,
            user_id: application.userId,
            decision: input.decision === 'approve' ? 'approved' : 'rejected',
            reason_code: input.reason_code,
            decided_by: administratorId,
          },
        });
        return projectTrainer(updated);
      },
    });
    return result.value;
  }
}
