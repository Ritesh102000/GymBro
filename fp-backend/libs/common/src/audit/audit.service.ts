import { Injectable } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';

export interface AuditInput {
  actorId?: string;
  actorType: 'USER' | 'ADMIN' | 'SYSTEM' | 'ANONYMOUS';
  action: string;
  resourceType: string;
  resourceId?: string;
  outcome: 'SUCCESS' | 'DENIED' | 'FAILURE';
  correlationId?: string;
  metadata?: Prisma.InputJsonObject;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  write(
    input: AuditInput,
    client: PrismaClient | Prisma.TransactionClient = this.prisma,
  ): Promise<unknown> {
    return client.auditRecord.create({
      data: {
        actorId: input.actorId,
        actorType: input.actorType,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        outcome: input.outcome,
        correlationId: input.correlationId,
        metadata: input.metadata ?? {},
        occurredAt: new Date(),
      },
    });
  }
}
