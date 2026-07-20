import type { Prisma, PrismaClient } from '@prisma/client';

export type TransactionClient = Prisma.TransactionClient;

export function inTransaction<T>(
  prisma: PrismaClient,
  operation: (transaction: TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(operation, {
    isolationLevel: 'Serializable',
    maxWait: 5_000,
    timeout: 10_000,
  });
}
