import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { DomainEvent } from '../event-envelope';

@Injectable()
export class OutboxService {
  enqueue<TPayload extends Record<string, unknown>>(
    transaction: Prisma.TransactionClient,
    event: DomainEvent<TPayload>,
  ): Promise<unknown> {
    return transaction.outboxEvent.create({
      data: {
        eventId: event.eventId,
        eventType: event.eventType,
        schemaVersion: event.schemaVersion,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        aggregateVersion: event.aggregateVersion,
        correlationId: event.correlationId,
        causationId: event.causationId,
        producer: event.producer,
        payload: event.payload as Prisma.InputJsonObject,
        availableAt: event.occurredAt,
      },
    });
  }
}
