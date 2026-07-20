import { ConflictException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { InboxService } from '@events/inbox/inbox.service';
import { PrismaService } from '@database/prisma.service';

const prisma = new PrismaService();

describe('cross-cutting persistence primitives', () => {
  const idempotency = new IdempotencyService(prisma);
  const inbox = new InboxService(prisma);

  beforeAll(async () => prisma.$connect());
  afterAll(async () => prisma.$disconnect());

  it('replays the stored result and rejects a changed payload', async () => {
    const key = randomUUID();
    const input = {
      actorId: randomUUID(),
      scope: 'test',
      operation: 'create',
      key,
      payload: { value: 1 },
      execute: (): Promise<{ id: string; accepted: boolean }> =>
        Promise.resolve({ id: randomUUID(), accepted: true }),
    };
    const first = await idempotency.execute(input);
    const replay = await idempotency.execute(input);
    expect(first.replayed).toBe(false);
    expect(replay).toEqual({ replayed: true, value: first.value });
    await expect(idempotency.execute({ ...input, payload: { value: 2 } })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('executes an inbox side effect once for an event/consumer pair', async () => {
    const eventId = randomUUID();
    const aggregateId = randomUUID();
    const sideEffect = (
      transaction: Parameters<Parameters<InboxService['once']>[3]>[0],
    ): Promise<unknown> =>
      transaction.outboxEvent.create({
        data: {
          eventId: randomUUID(),
          eventType: 'test.processed',
          aggregateType: 'test',
          aggregateId,
          aggregateVersion: 1,
          schemaVersion: 1,
          producer: 'integration-test',
          payload: {},
        },
      });
    const first = await inbox.once(eventId, 'test.received', 'test-consumer', sideEffect);
    const replay = await inbox.once(eventId, 'test.received', 'test-consumer', sideEffect);
    expect(first.duplicate).toBe(false);
    expect(replay).toEqual({ duplicate: true });
    await expect(prisma.outboxEvent.count({ where: { aggregateId } })).resolves.toBe(1);
  });
});
