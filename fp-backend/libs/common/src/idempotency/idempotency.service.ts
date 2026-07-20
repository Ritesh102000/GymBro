import { ConflictException, Injectable } from '@nestjs/common';
import { IdempotencyStatus, Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '@database/prisma.service';

interface ExecuteInput<T> {
  actorId: string;
  scope: string;
  operation: string;
  key: string;
  payload: unknown;
  execute: (transaction: Prisma.TransactionClient) => Promise<T>;
  resultReference?: (result: T) => string | undefined;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) =>
      left.localeCompare(right),
    );
    return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${canonical(child)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function requestHash(payload: unknown): string {
  return createHash('sha256').update(canonical(payload)).digest('hex');
}

@Injectable()
export class IdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  async execute<T>(input: ExecuteInput<T>): Promise<{ replayed: boolean; value: T }> {
    const hash = requestHash(input.payload);
    const existing = await this.prisma.idempotencyRecord.findUnique({
      where: {
        actorId_scope_operation_key: {
          actorId: input.actorId,
          scope: input.scope,
          operation: input.operation,
          key: input.key,
        },
      },
    });
    if (existing)
      return this.resolveExisting<T>(
        existing.requestHash,
        hash,
        existing.status,
        existing.responseBody,
      );

    try {
      const value = await this.prisma.$transaction(async (transaction) => {
        const record = await transaction.idempotencyRecord.create({
          data: {
            actorId: input.actorId,
            scope: input.scope,
            operation: input.operation,
            key: input.key,
            requestHash: hash,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            lockedUntil: new Date(Date.now() + 30_000),
          },
        });
        const result = await input.execute(transaction);
        await transaction.idempotencyRecord.update({
          where: { id: record.id },
          data: {
            status: IdempotencyStatus.COMPLETED,
            responseStatus: 200,
            responseBody: result as Prisma.InputJsonValue,
            resultRef: input.resultReference?.(result),
            lockedUntil: null,
          },
        });
        return result;
      });
      return { replayed: false, value };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const concurrent = await this.prisma.idempotencyRecord.findUniqueOrThrow({
          where: {
            actorId_scope_operation_key: {
              actorId: input.actorId,
              scope: input.scope,
              operation: input.operation,
              key: input.key,
            },
          },
        });
        return this.resolveExisting<T>(
          concurrent.requestHash,
          hash,
          concurrent.status,
          concurrent.responseBody,
        );
      }
      throw error;
    }
  }

  private resolveExisting<T>(
    existingHash: string,
    newHash: string,
    status: IdempotencyStatus,
    responseBody: Prisma.JsonValue | null,
  ): { replayed: true; value: T } {
    if (existingHash !== newHash) {
      throw new ConflictException({
        code: 'IDEMPOTENCY_KEY_REUSED',
        message: 'The idempotency key was already used with a different request',
      });
    }
    if (status !== IdempotencyStatus.COMPLETED || responseBody === null) {
      throw new ConflictException({
        code: 'REQUEST_IN_PROGRESS',
        message: 'Request is already in progress',
      });
    }
    return { replayed: true, value: responseBody as T };
  }
}
