import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';

@Injectable()
export class InboxService {
  constructor(private readonly prisma: PrismaService) {}

  async once<T>(
    eventId: string,
    eventType: string,
    consumer: string,
    sideEffect: (transaction: Prisma.TransactionClient) => Promise<T>,
  ): Promise<{ duplicate: boolean; result?: T }> {
    try {
      const result = await this.prisma.$transaction(async (transaction) => {
        await transaction.inboxEvent.create({
          data: { eventId, eventType, consumer, processedAt: new Date() },
        });
        return sideEffect(transaction);
      });
      return { duplicate: false, result };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return { duplicate: true };
      }
      throw error;
    }
  }
}
