import { BookingStatus } from '@prisma/client';

const transitions: Record<BookingStatus, readonly BookingStatus[]> = {
  PENDING_PAYMENT: [BookingStatus.CONFIRMED, BookingStatus.CANCELED],
  CONFIRMED: [
    BookingStatus.RESCHEDULE_REQUESTED,
    BookingStatus.CANCELED,
    BookingStatus.COMPLETED,
    BookingStatus.CLIENT_NO_SHOW,
    BookingStatus.TRAINER_NO_SHOW,
  ],
  RESCHEDULE_REQUESTED: [BookingStatus.CONFIRMED, BookingStatus.CANCELED],
  CANCELED: [BookingStatus.REFUND_PENDING],
  COMPLETED: [],
  CLIENT_NO_SHOW: [],
  TRAINER_NO_SHOW: [BookingStatus.REFUND_PENDING],
  REFUND_PENDING: [BookingStatus.REFUNDED],
  REFUNDED: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return transitions[from].includes(to);
}
