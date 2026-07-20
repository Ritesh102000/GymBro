import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const prisma = new PrismaClient();

describe('database foundation', () => {
  beforeAll(async () => prisma.$connect());
  afterAll(async () => prisma.$disconnect());

  it('rolls back all work when a transaction fails', async () => {
    const email = `rollback-${randomUUID()}@example.invalid`;
    await expect(
      prisma.$transaction(async (transaction) => {
        await transaction.user.create({ data: { emailNormalized: email } });
        throw new Error('force rollback');
      }),
    ).rejects.toThrow('force rollback');
    await expect(prisma.user.findUnique({ where: { emailNormalized: email } })).resolves.toBeNull();
  });

  it('gives every core table UUID primary keys and lifecycle timestamps', async () => {
    const violations = await prisma.$queryRaw<Array<{ table_name: string; missing: string }>>`
      WITH core_tables AS (
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
          AND table_name <> '_prisma_migrations'
      ), required(column_name) AS (
        VALUES ('id'), ('created_at'), ('updated_at'), ('deleted_at')
      )
      SELECT core_tables.table_name, required.column_name AS missing
      FROM core_tables CROSS JOIN required
      WHERE NOT EXISTS (
        SELECT 1 FROM information_schema.columns columns
        WHERE columns.table_schema = 'public'
          AND columns.table_name = core_tables.table_name
          AND columns.column_name = required.column_name
      )
    `;
    expect(violations).toEqual([]);

    const nonUuidKeys = await prisma.$queryRaw<Array<{ table_name: string; data_type: string }>>`
      SELECT table_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name <> '_prisma_migrations'
        AND column_name = 'id'
        AND data_type <> 'uuid'
    `;
    expect(nonUuidKeys).toEqual([]);
  });

  it('rejects mutation of append-only audit history', async () => {
    const audit = await prisma.auditRecord.create({
      data: {
        actorType: 'SYSTEM',
        action: 'foundation.test',
        resourceType: 'test',
        outcome: 'SUCCESS',
        occurredAt: new Date(),
      },
    });
    await expect(
      prisma.auditRecord.update({ where: { id: audit.id }, data: { outcome: 'FAILURE' } }),
    ).rejects.toThrow(/append-only/);
  });
});
