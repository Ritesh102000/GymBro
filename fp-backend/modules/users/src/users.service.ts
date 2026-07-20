import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatus, ConsentType, RequestStatus } from '@prisma/client';
import { AuditService } from '@common/audit/audit.service';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { PrismaService } from '@database/prisma.service';
import { projectUser, userProjectionInclude } from '@identity/user-projection';
import type { UserProjection } from '@identity/auth.types';
import type {
  AccountDeletionDto,
  CreateConsentDto,
  DataExportDto,
  UpdateCurrentUserDto,
} from './dto/user.dto';

const consentType: Record<string, ConsentType> = {
  terms_of_service: ConsentType.TERMS_OF_SERVICE,
  privacy_policy: ConsentType.PRIVACY_POLICY,
  health_data_processing: ConsentType.HEALTH_DATA_PROCESSING,
  ai_text_assistance: ConsentType.AI_TEXT_ASSISTANCE,
  ai_image_processing: ConsentType.AI_IMAGE_PROCESSING,
  media_processing: ConsentType.MEDIA_PROCESSING,
  analytics: ConsentType.ANALYTICS,
};

const consentPurpose = Object.fromEntries(
  Object.entries(consentType).map(([key, value]) => [value, key]),
);

interface ConsentProjection {
  id: string;
  user_id: string;
  purpose: string;
  document_version: string;
  granted: boolean;
  recorded_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface ExportProjection {
  id: string;
  user_id: string;
  status: string;
  format: 'json';
  expires_at: string | null;
  failure_code: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface DeletionProjection {
  id: string;
  user_id: string;
  status: string;
  requested_at: string;
  effective_at: string | null;
  legal_hold: boolean;
  retention_exception_codes: string[];
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly audit: AuditService,
  ) {}

  async current(userId: string): Promise<UserProjection> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: userProjectionInclude,
    });
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    return projectUser(user);
  }

  async update(userId: string, input: UpdateCurrentUserDto, key: string): Promise<UserProjection> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'users',
      operation: 'update_current',
      key,
      payload: input,
      execute: async (transaction) => {
        await transaction.userProfile.update({
          where: { userId },
          data: {
            displayName: input.display_name,
            timezone: input.timezone,
            locale: input.locale,
            fitnessLevel: input.fitness_level,
            goals: input.goals,
          },
        });
        if (input.preferences) {
          await transaction.userPreference.update({
            where: { userId },
            data: {
              pushNotifications: input.preferences.push_enabled,
              emailNotifications: input.preferences.email_enabled,
              units: input.preferences.measurement_system.toUpperCase(),
            },
          });
        }
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'profile.updated',
            resourceType: 'user',
            resourceId: userId,
            outcome: 'SUCCESS',
          },
          transaction,
        );
        const user = await transaction.user.findUniqueOrThrow({
          where: { id: userId },
          include: userProjectionInclude,
        });
        return projectUser(user);
      },
    });
    return result.value;
  }

  async recordConsent(
    userId: string,
    input: CreateConsentDto,
    key: string,
  ): Promise<ConsentProjection> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'users',
      operation: 'record_consent',
      key,
      payload: input,
      execute: async (transaction) => {
        const now = new Date();
        const consent = await transaction.consentRecord.create({
          data: {
            userId,
            type: consentType[input.purpose]!,
            policyVersion: input.document_version,
            granted: input.granted,
            source: 'mobile',
            occurredAt: now,
          },
        });
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: input.granted ? 'consent.granted' : 'consent.withdrawn',
            resourceType: 'consent',
            resourceId: consent.id,
            outcome: 'SUCCESS',
            metadata: { purpose: input.purpose, policy_version: input.document_version },
          },
          transaction,
        );
        return this.projectConsent(consent);
      },
    });
    return result.value;
  }

  async requestExport(
    userId: string,
    input: DataExportDto,
    key: string,
  ): Promise<ExportProjection> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'privacy',
      operation: 'export',
      key,
      payload: input,
      execute: async (transaction) => {
        const record = await transaction.dataExportRequest.create({ data: { userId } });
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'privacy.export_requested',
            resourceType: 'data_export_request',
            resourceId: record.id,
            outcome: 'SUCCESS',
          },
          transaction,
        );
        return this.projectExport(record);
      },
    });
    return result.value;
  }

  async exportStatus(userId: string, requestId: string): Promise<ExportProjection> {
    const record = await this.prisma.dataExportRequest.findFirst({
      where: { id: requestId, userId, deletedAt: null },
    });
    if (!record)
      throw new NotFoundException({
        code: 'EXPORT_NOT_FOUND',
        message: 'Export request not found',
      });
    return this.projectExport(record);
  }

  async exportDownload(
    userId: string,
    requestId: string,
  ): Promise<{ url: string; expires_at: string }> {
    const record = await this.prisma.dataExportRequest.findFirst({
      where: { id: requestId, userId, deletedAt: null },
    });
    if (!record)
      throw new NotFoundException({
        code: 'EXPORT_NOT_FOUND',
        message: 'Export request not found',
      });
    if (record.status !== RequestStatus.READY || !record.objectKey || !record.expiresAt) {
      throw new ConflictException({ code: 'EXPORT_NOT_READY', message: 'Export is not ready' });
    }
    return {
      url: `https://download.invalid/${encodeURIComponent(record.objectKey)}`,
      expires_at: record.expiresAt.toISOString(),
    };
  }

  async requestDeletion(
    userId: string,
    input: AccountDeletionDto,
    key: string,
  ): Promise<DeletionProjection> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'privacy',
      operation: 'delete_account',
      key,
      payload: input,
      execute: async (transaction) => {
        const existing = await transaction.accountDeletionRequest.findFirst({
          where: { userId, status: { in: [RequestStatus.REQUESTED, RequestStatus.PROCESSING] } },
        });
        if (existing) return this.projectDeletion(existing);
        const record = await transaction.accountDeletionRequest.create({
          data: { userId, scheduledFor: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
        });
        await transaction.user.update({
          where: { id: userId },
          data: { status: AccountStatus.DELETION_PENDING },
        });
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'privacy.deletion_requested',
            resourceType: 'account_deletion_request',
            resourceId: record.id,
            outcome: 'SUCCESS',
            metadata: input.reason ? { reason_supplied: true } : {},
          },
          transaction,
        );
        return this.projectDeletion(record);
      },
    });
    return result.value;
  }

  async deletionStatus(userId: string, requestId: string): Promise<DeletionProjection> {
    const record = await this.prisma.accountDeletionRequest.findFirst({
      where: { id: requestId, userId, deletedAt: null },
    });
    if (!record)
      throw new NotFoundException({
        code: 'DELETION_NOT_FOUND',
        message: 'Deletion request not found',
      });
    return this.projectDeletion(record);
  }

  async cancelDeletion(
    userId: string,
    requestId: string,
    key: string,
  ): Promise<DeletionProjection> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'privacy',
      operation: 'cancel_deletion',
      key,
      payload: { requestId },
      execute: async (transaction) => {
        const record = await transaction.accountDeletionRequest.findFirst({
          where: { id: requestId, userId },
        });
        if (!record)
          throw new NotFoundException({
            code: 'DELETION_NOT_FOUND',
            message: 'Deletion request not found',
          });
        if (record.legalHold || record.status !== RequestStatus.REQUESTED) {
          throw new ConflictException({
            code: 'DELETION_NOT_CANCELABLE',
            message: 'Deletion cannot be canceled',
          });
        }
        const updated = await transaction.accountDeletionRequest.update({
          where: { id: record.id },
          data: { status: RequestStatus.CANCELED, canceledAt: new Date() },
        });
        await transaction.user.update({
          where: { id: userId },
          data: { status: AccountStatus.ACTIVE },
        });
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'privacy.deletion_canceled',
            resourceType: 'account_deletion_request',
            resourceId: record.id,
            outcome: 'SUCCESS',
          },
          transaction,
        );
        return this.projectDeletion(updated);
      },
    });
    return result.value;
  }

  private projectConsent(record: {
    id: string;
    userId: string;
    type: ConsentType;
    policyVersion: string;
    granted: boolean;
    occurredAt: Date;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): ConsentProjection {
    return {
      id: record.id,
      user_id: record.userId,
      purpose: consentPurpose[record.type]!,
      document_version: record.policyVersion,
      granted: record.granted,
      recorded_at: record.occurredAt.toISOString(),
      created_at: record.createdAt.toISOString(),
      updated_at: record.updatedAt.toISOString(),
      deleted_at: record.deletedAt?.toISOString() ?? null,
    };
  }

  private projectExport(record: {
    id: string;
    userId: string;
    status: RequestStatus;
    expiresAt: Date | null;
    failureCode: string | null;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): ExportProjection {
    const statuses: Partial<Record<RequestStatus, string>> = {
      REQUESTED: 'requested',
      PROCESSING: 'collecting',
      READY: 'ready',
      FAILED: 'failed',
      EXPIRED: 'expired',
    };
    return {
      id: record.id,
      user_id: record.userId,
      status: statuses[record.status] ?? 'failed',
      format: 'json',
      expires_at: record.expiresAt?.toISOString() ?? null,
      failure_code: record.failureCode,
      created_at: record.createdAt.toISOString(),
      updated_at: record.updatedAt.toISOString(),
      deleted_at: record.deletedAt?.toISOString() ?? null,
    };
  }

  private projectDeletion(record: {
    id: string;
    userId: string;
    status: RequestStatus;
    scheduledFor: Date | null;
    legalHold: boolean;
    retentionExceptionCodes: string[];
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): DeletionProjection {
    const status = record.legalHold
      ? 'blocked_by_legal_hold'
      : ((
          {
            REQUESTED: 'scheduled',
            PROCESSING: 'processing',
            COMPLETED: 'completed',
            CANCELED: 'cancelled',
          } as Record<string, string>
        )[record.status] ?? 'requested');
    return {
      id: record.id,
      user_id: record.userId,
      status,
      requested_at: record.createdAt.toISOString(),
      effective_at: record.scheduledFor?.toISOString() ?? null,
      legal_hold: record.legalHold,
      retention_exception_codes: record.retentionExceptionCodes,
      created_at: record.createdAt.toISOString(),
      updated_at: record.updatedAt.toISOString(),
      deleted_at: record.deletedAt?.toISOString() ?? null,
    };
  }
}
