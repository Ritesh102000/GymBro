import { Injectable } from '@nestjs/common';
import { type IdentityProvider, type Prisma } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';

@Injectable()
export class IdentityRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByProviderSubject(
    provider: IdentityProvider,
    subject: string,
  ): Promise<Prisma.IdentitySubjectGetPayload<{ include: { user: true } }> | null> {
    return this.prisma.identitySubject.findUnique({
      where: { provider_subject: { provider, subject } },
      include: { user: true },
    });
  }

  async recordAuthentication(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastAuthenticatedAt: new Date() },
    });
  }

  async grantRole(
    userId: string,
    roleKey: string,
    grantedBy?: string,
    transaction: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const role = await transaction.role.findUniqueOrThrow({ where: { key: roleKey } });
    await transaction.userRole.upsert({
      where: { userId_roleId: { userId, roleId: role.id } },
      create: { userId, roleId: role.id, grantedBy },
      update: { deletedAt: null, grantedBy },
    });
  }
}
