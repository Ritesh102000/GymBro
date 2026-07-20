import { ConflictException } from '@nestjs/common';
import { BookingStatus, type Prisma } from '@prisma/client';

export const blockingBookingStatuses = [
  BookingStatus.PENDING_PAYMENT,
  BookingStatus.CONFIRMED,
  BookingStatus.RESCHEDULE_REQUESTED,
] as const;

export type ScheduleWindow = {
  startsAt: Date;
  endsAt: Date;
};

export async function assertClientScheduleAvailable(
  transaction: Prisma.TransactionClient,
  clientId: string,
  windows: ScheduleWindow[],
  excludeBookingId?: string,
): Promise<void> {
  if (windows.length === 0) return;

  // Serialize schedule mutations for one customer. The database trigger uses
  // the same lock, so concurrent requests cannot both pass the overlap check.
  await transaction.$executeRaw`
    SELECT pg_advisory_xact_lock(hashtextextended(${clientId}, 0))
  `;

  const conflict = await transaction.booking.findFirst({
    where: {
      clientId,
      deletedAt: null,
      status: { in: [...blockingBookingStatuses] },
      ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
      OR: windows.map((window) => ({
        startsAt: { lt: window.endsAt },
        endsAt: { gt: window.startsAt },
      })),
    },
    select: { id: true },
  });

  if (conflict)
    throw new ConflictException({
      code: 'CLIENT_SCHEDULE_CONFLICT',
      message: 'You already have a session scheduled during one or more selected times',
    });
}
