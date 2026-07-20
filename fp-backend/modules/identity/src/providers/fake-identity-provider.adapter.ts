import { Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { IdentityProviderAdapter, ProviderIdentity } from './identity-provider.adapter';
import { PrismaService } from '@database/prisma.service';

const scrypt = promisify(scryptCallback);
const DUMMY =
  'v1:00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000';

async function hashPassword(
  password: string,
  salt = randomUUID().replaceAll('-', ''),
): Promise<string> {
  const derived = (await scrypt(password, salt, 32)) as Buffer;
  return `v1:${salt}:${derived.toString('hex')}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [, salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const actual = (await scrypt(password, salt, 32)) as Buffer;
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

@Injectable()
export class FakeIdentityProviderAdapter implements IdentityProviderAdapter {
  private readonly records = new Map<string, { subject: string; passwordHash: string }>();

  constructor(@Optional() private readonly prisma?: PrismaService) {}

  async signUp(identifier: string, password: string): Promise<ProviderIdentity> {
    const persisted = await this.prisma?.localIdentityCredential.findUnique({
      where: { identifier },
    });
    if ((persisted && !persisted.deletedAt) || this.records.has(identifier))
      throw new Error('PROVIDER_SUBJECT_EXISTS');
    const subject = randomUUID();
    const passwordHash = await hashPassword(password);
    if (this.prisma)
      await this.prisma.localIdentityCredential.upsert({
        where: { identifier },
        create: { identifier, subject, passwordHash },
        update: { subject, passwordHash, deletedAt: null },
      });
    else this.records.set(identifier, { subject, passwordHash });
    return { subject, verified: true };
  }

  async authenticate(identifier: string, password: string): Promise<ProviderIdentity> {
    const persisted = await this.prisma?.localIdentityCredential.findFirst({
      where: { identifier, deletedAt: null },
    });
    const record = persisted ?? this.records.get(identifier);
    const valid = await verifyPassword(password, record?.passwordHash ?? DUMMY);
    if (!record || !valid) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid credentials',
      });
    }
    return { subject: record.subject, verified: true };
  }

  async startRecovery(identifier: string): Promise<void> {
    await Promise.resolve(identifier);
  }

  async resetPassword(identifier: string, newPassword: string): Promise<void> {
    const passwordHash = await hashPassword(newPassword);
    if (this.prisma) {
      await this.prisma.localIdentityCredential.updateMany({
        where: { identifier, deletedAt: null },
        data: { passwordHash },
      });
      return;
    }
    const record = this.records.get(identifier);
    if (record) record.passwordHash = passwordHash;
  }
}
