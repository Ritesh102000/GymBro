import { AccountStatus } from '@prisma/client';

export function canAuthenticate(status: AccountStatus, deletedAt: Date | null): boolean {
  return (
    deletedAt === null && (status === AccountStatus.ACTIVE || status === AccountStatus.PENDING)
  );
}
