import { IdentityProvider } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '@database/prisma.service';
import { IdentityRepository } from '@identity/repositories/identity.repository';

const prisma = new PrismaService();
const repository = new IdentityRepository(prisma);

describe('identity repository constraints', () => {
  beforeAll(async () => prisma.$connect());
  afterAll(async () => prisma.$disconnect());

  it('grants each user/role pair once across retries', async () => {
    const user = await prisma.user.create({
      data: { emailNormalized: `role-${randomUUID()}@example.invalid` },
    });
    await repository.grantRole(user.id, 'client');
    await repository.grantRole(user.id, 'client');
    await expect(prisma.userRole.count({ where: { userId: user.id } })).resolves.toBe(1);
  });

  it('prevents one provider subject from mapping to two platform users', async () => {
    const subject = randomUUID();
    const first = await prisma.user.create({
      data: {
        emailNormalized: `subject-a-${randomUUID()}@example.invalid`,
        identities: { create: { provider: IdentityProvider.FAKE, subject } },
      },
    });
    const second = await prisma.user.create({
      data: { emailNormalized: `subject-b-${randomUUID()}@example.invalid` },
    });
    await expect(
      prisma.identitySubject.create({
        data: { userId: second.id, provider: IdentityProvider.FAKE, subject },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
    await expect(
      repository.findByProviderSubject(IdentityProvider.FAKE, subject),
    ).resolves.toMatchObject({
      userId: first.id,
    });
  });
});
