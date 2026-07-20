import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MediaStatus, type MediaAsset } from '@prisma/client';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { PrismaService } from '@database/prisma.service';
import { OutboxService } from '@events/outbox/outbox.service';
import { StorageService } from '@storage/storage.service';
import type { MediaResultDto, RequestMediaUploadDto } from './dto/media.dto';

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly storage: StorageService,
    private readonly outbox: OutboxService,
  ) {}

  async requestUpload(userId: string, input: RequestMediaUploadDto, key: string): Promise<object> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'media',
      operation: 'request_upload',
      key,
      payload: input,
      execute: async (transaction) => {
        const objectKey = `${input.purpose}/${userId}/${randomUUID()}`;
        const media = await transaction.mediaAsset.create({
          data: {
            ownerId: userId,
            purpose: input.purpose,
            quarantineKey: objectKey,
            contentType: input.content_type,
            sizeBytes: input.size_bytes,
            checksumSha256: input.checksum_sha256,
          },
        });
        const upload = await this.storage.signedQuarantineUpload({
          key: objectKey,
          contentType: input.content_type,
          sizeBytes: input.size_bytes,
          checksumSha256: input.checksum_sha256,
        });
        return {
          media_id: media.id,
          upload_url: upload.url,
          expires_in_seconds: upload.expiresInSeconds,
          required_headers: upload.requiredHeaders,
        };
      },
    });
    return result.value;
  }

  async complete(userId: string, mediaId: string, key: string): Promise<object> {
    const media = await this.owned(userId, mediaId);
    const head = await this.storage.quarantineHead(media.quarantineKey);
    if (
      head.sizeBytes !== media.sizeBytes ||
      head.contentType !== media.contentType ||
      head.checksumSha256 !== media.checksumSha256
    ) {
      throw new ConflictException({
        code: 'UPLOAD_METADATA_MISMATCH',
        message: 'Upload metadata does not match',
      });
    }
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'media',
      operation: 'complete_upload',
      key,
      payload: { mediaId },
      execute: async (transaction) => {
        const updated = await transaction.mediaAsset.updateMany({
          where: { id: mediaId, ownerId: userId, status: MediaStatus.REQUESTED },
          data: { status: MediaStatus.UPLOADED },
        });
        if (updated.count !== 1)
          throw new ConflictException({
            code: 'MEDIA_STATE_CONFLICT',
            message: 'Upload is already completed',
          });
        await this.outbox.enqueue(transaction, {
          eventId: randomUUID(),
          eventType: 'media.uploaded',
          schemaVersion: 1,
          aggregateType: 'media_asset',
          aggregateId: media.id,
          aggregateVersion: 1,
          occurredAt: new Date(),
          producer: 'fp-backend',
          payload: {
            version: 1,
            media_id: media.id,
            purpose: media.purpose,
            quarantine_ref: media.quarantineKey,
            content_type: media.contentType,
            size_bytes: media.sizeBytes,
            checksum_sha256: media.checksumSha256,
          },
        });
        return { media_id: media.id, status: 'uploaded' };
      },
    });
    return result.value;
  }

  async status(userId: string, mediaId: string): Promise<object> {
    const media = await this.owned(userId, mediaId);
    return this.project(media);
  }

  async delivery(userId: string, mediaId: string): Promise<object> {
    const media = await this.owned(userId, mediaId);
    if (media.status !== MediaStatus.READY || !media.safeObjectKey)
      throw new ConflictException({ code: 'MEDIA_NOT_READY', message: 'Media is not available' });
    return this.storage.signedDelivery(media.safeObjectKey);
  }

  async acceptResult(input: MediaResultDto, secret: string | undefined): Promise<object> {
    this.verifyWorkerSecret(secret);
    const target = {
      ready: MediaStatus.READY,
      rejected: MediaStatus.REJECTED,
      quarantined: MediaStatus.QUARANTINED,
    }[input.status];
    if (target === MediaStatus.READY && !input.safe_object_key)
      throw new ConflictException({
        code: 'SAFE_OBJECT_REQUIRED',
        message: 'Ready media needs a safe object',
      });
    const media = await this.prisma.mediaAsset.update({
      where: { id: input.media_id },
      data: {
        status: target,
        safeObjectKey: input.safe_object_key,
        thumbnailKey: input.thumbnail_key,
        decisionCode: input.decision_code,
        readyAt: target === MediaStatus.READY ? new Date() : null,
      },
    });
    return this.project(media);
  }

  private async owned(userId: string, mediaId: string): Promise<MediaAsset> {
    const media = await this.prisma.mediaAsset.findFirst({
      where: { id: mediaId, ownerId: userId, deletedAt: null },
    });
    if (!media)
      throw new NotFoundException({ code: 'MEDIA_NOT_FOUND', message: 'Media not found' });
    return media;
  }

  private verifyWorkerSecret(secret: string | undefined): void {
    const expected = process.env.MEDIA_WORKER_SECRET ?? 'local-media-worker-secret';
    const valid =
      secret?.length === expected.length &&
      timingSafeEqual(Buffer.from(secret), Buffer.from(expected));
    if (!valid)
      throw new ForbiddenException({
        code: 'WORKER_FORBIDDEN',
        message: 'Invalid worker credential',
      });
  }

  private project(media: MediaAsset): object {
    return {
      id: media.id,
      purpose: media.purpose,
      status: media.status.toLowerCase(),
      content_type: media.contentType,
      size_bytes: media.sizeBytes,
      decision_code: media.decisionCode,
      created_at: media.createdAt.toISOString(),
      ready_at: media.readyAt?.toISOString() ?? null,
    };
  }
}
