import { BookingStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { canTransition } from './booking-state';

describe('booking state machine', () => {
  it('allows payment confirmation', () =>
    expect(canTransition(BookingStatus.PENDING_PAYMENT, BookingStatus.CONFIRMED)).toBe(true));
  it('keeps terminal completion immutable', () =>
    expect(canTransition(BookingStatus.COMPLETED, BookingStatus.CANCELED)).toBe(false));
});
