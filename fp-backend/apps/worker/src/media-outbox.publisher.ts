import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { OutboxStatus } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import { StorageService } from '@storage/storage.service';

@Injectable()
export class MediaOutboxPublisher implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.tick(), 2_000);
    void this.tick();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.running || !process.env.MEDIA_QUEUE_URL) return;
    this.running = true;
    try {
      const events = await this.prisma.outboxEvent.findMany({
        where: {
          eventType: 'media.uploaded',
          status: OutboxStatus.PENDING,
          availableAt: { lte: new Date() },
        },
        orderBy: { createdAt: 'asc' },
        take: 10,
      });
      for (const event of events) {
        try {
          await this.storage.enqueueMediaJob(event.payload as object);
          await this.prisma.outboxEvent.update({
            where: { id: event.id },
            data: {
              status: OutboxStatus.PUBLISHED,
              publishedAt: new Date(),
              attemptCount: { increment: 1 },
            },
          });
        } catch (error) {
          const attempts = event.attemptCount + 1;
          await this.prisma.outboxEvent.update({
            where: { id: event.id },
            data: {
              status: attempts >= 10 ? OutboxStatus.FAILED : OutboxStatus.PENDING,
              attemptCount: attempts,
              availableAt: new Date(Date.now() + Math.min(300, 2 ** attempts) * 1_000),
              lastErrorCode: error instanceof Error ? error.name.slice(0, 64) : 'PUBLISH_FAILED',
            },
          });
        }
      }
    } finally {
      this.running = false;
    }
  }
}
