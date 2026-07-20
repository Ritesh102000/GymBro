import { BookingStatus } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { assertClientScheduleAvailable } from './client-schedule';

function transactionWith(conflict: { id: string } | null): {
  $executeRaw: ReturnType<typeof vi.fn>;
  booking: { findFirst: ReturnType<typeof vi.fn> };
} {
  return {
    $executeRaw: vi.fn().mockResolvedValue(0),
    booking: { findFirst: vi.fn().mockResolvedValue(conflict) },
  };
}

describe('customer schedule overlap protection', () => {
  const window = {
    startsAt: new Date('2026-07-27T01:30:00.000Z'),
    endsAt: new Date('2026-07-27T02:30:00.000Z'),
  };

  it('rejects a new session that overlaps an existing customer booking', async () => {
    const transaction = transactionWith({ id: 'existing-booking' });

    await expect(
      assertClientScheduleAvailable(transaction as never, 'client-1', [window]),
    ).rejects.toMatchObject({
      response: { code: 'CLIENT_SCHEDULE_CONFLICT' },
    });

    expect(transaction.booking.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          clientId: 'client-1',
          status: {
            in: [
              BookingStatus.PENDING_PAYMENT,
              BookingStatus.CONFIRMED,
              BookingStatus.RESCHEDULE_REQUESTED,
            ],
          },
        }),
      }),
    );
  });

  it('permits a non-overlapping customer schedule', async () => {
    const transaction = transactionWith(null);
    await expect(
      assertClientScheduleAvailable(transaction as never, 'client-1', [window]),
    ).resolves.toBeUndefined();
  });
});
