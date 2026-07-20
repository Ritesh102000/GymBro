import { createHash } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BookingStatus,
  ScheduleChangeStatus,
  SlotStatus,
  type Booking as BookingRecord,
} from '@prisma/client';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { PrismaService } from '@database/prisma.service';
import type { CreateScheduleChangeDto, RespondScheduleChangeDto } from './dto/marketplace.dto';
import { assertClientScheduleAvailable } from './client-schedule';

@Injectable()
export class ScheduleChangeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
  ) {}

  async list(userId: string, roles: string[], bookingId: string): Promise<object> {
    await this.expireStale();
    await this.authorizedBooking(userId, roles, bookingId);
    const data = await this.prisma.scheduleChangeRequest.findMany({
      where: { bookingId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return { data: data.map((request) => this.project(request)) };
  }

  async propose(
    userId: string,
    roles: string[],
    bookingId: string,
    input: CreateScheduleChangeDto,
    key: string,
  ): Promise<object> {
    await this.expireStale();
    const booking = await this.authorizedBooking(userId, roles, bookingId);
    if (!booking.enrollmentId || booking.status !== BookingStatus.CONFIRMED)
      throw new ConflictException({
        code: 'SCHEDULE_CHANGE_NOT_ALLOWED',
        message: 'Only confirmed package sessions can be rescheduled',
      });
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'schedule_change',
      operation: `propose:${bookingId}`,
      key,
      payload: input,
      execute: async (transaction) => {
        const active = await transaction.scheduleChangeRequest.findFirst({
          where: { bookingId, status: ScheduleChangeStatus.PROPOSED, deletedAt: null },
        });
        if (active)
          throw new ConflictException({
            code: 'SCHEDULE_CHANGE_ALREADY_PROPOSED',
            message: 'Respond to the existing timing proposal first',
          });
        const proposed = await transaction.slot.findFirst({
          where: {
            id: input.proposed_slot_id,
            trainerProfileId: booking.trainerProfileId,
            status: SlotStatus.OPEN,
            startsAt: { gt: new Date() },
            deletedAt: null,
          },
        });
        if (!proposed || proposed.endsAt.getTime() - proposed.startsAt.getTime() !== 60 * 60_000)
          throw new ConflictException({
            code: 'PROPOSED_SLOT_UNAVAILABLE',
            message: 'The proposed one-hour slot is unavailable',
          });
        await assertClientScheduleAvailable(transaction, booking.clientId, [proposed], booking.id);
        const held = await transaction.slot.updateMany({
          where: { id: proposed.id, status: SlotStatus.OPEN },
          data: { status: SlotStatus.HELD },
        });
        if (held.count !== 1)
          throw new ConflictException({
            code: 'PROPOSED_SLOT_UNAVAILABLE',
            message: 'The proposed slot was just taken',
          });
        const request = await transaction.scheduleChangeRequest.create({
          data: {
            bookingId,
            proposedSlotId: proposed.id,
            requestedBy: userId,
            message: input.message?.trim(),
            idempotencyKey: createHash('sha256').update(`${userId}:${key}`).digest('hex'),
            expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
          },
        });
        return this.project(request);
      },
    });
    return result.value;
  }

  async respond(
    userId: string,
    roles: string[],
    requestId: string,
    input: RespondScheduleChangeDto,
    key: string,
  ): Promise<object> {
    await this.expireStale();
    const initial = await this.prisma.scheduleChangeRequest.findUnique({
      where: { id: requestId },
    });
    if (!initial)
      throw new NotFoundException({
        code: 'SCHEDULE_CHANGE_NOT_FOUND',
        message: 'Timing proposal not found',
      });
    await this.authorizedBooking(userId, roles, initial.bookingId);
    if (initial.requestedBy === userId && !roles.includes('admin'))
      throw new ForbiddenException({
        code: 'SCHEDULE_CHANGE_SELF_RESPONSE',
        message: 'The other participant must respond',
      });
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'schedule_change',
      operation: `respond:${requestId}`,
      key,
      payload: input,
      execute: async (transaction) => {
        const request = await transaction.scheduleChangeRequest.findUniqueOrThrow({
          where: { id: requestId },
        });
        const currentBooking = await transaction.booking.findUniqueOrThrow({
          where: { id: request.bookingId },
        });
        if (request.status !== ScheduleChangeStatus.PROPOSED)
          throw new ConflictException({
            code: 'SCHEDULE_CHANGE_ALREADY_RESOLVED',
            message: 'Timing proposal is already resolved',
          });
        const now = new Date();
        if (request.expiresAt <= now)
          throw new ConflictException({
            code: 'SCHEDULE_CHANGE_EXPIRED',
            message: 'Timing proposal expired',
          });
        if (!input.accept) {
          const rejected = await transaction.scheduleChangeRequest.update({
            where: { id: request.id },
            data: {
              status: ScheduleChangeStatus.REJECTED,
              respondedBy: userId,
              respondedAt: now,
            },
          });
          await transaction.slot.updateMany({
            where: { id: request.proposedSlotId, status: SlotStatus.HELD },
            data: { status: SlotStatus.OPEN },
          });
          return this.project(rejected);
        }
        if (currentBooking.status !== BookingStatus.CONFIRMED)
          throw new ConflictException({
            code: 'SCHEDULE_CHANGE_NOT_ALLOWED',
            message: 'The session is no longer eligible for a timing change',
          });
        const proposedSlot = await transaction.slot.findUniqueOrThrow({
          where: { id: request.proposedSlotId },
        });
        await assertClientScheduleAvailable(
          transaction,
          currentBooking.clientId,
          [proposedSlot],
          currentBooking.id,
        );
        const claimed = await transaction.slot.updateMany({
          where: {
            id: request.proposedSlotId,
            trainerProfileId: currentBooking.trainerProfileId,
            status: SlotStatus.HELD,
          },
          data: { status: SlotStatus.BOOKED },
        });
        if (claimed.count !== 1)
          throw new ConflictException({
            code: 'PROPOSED_SLOT_UNAVAILABLE',
            message: 'The proposed slot is unavailable',
          });
        await transaction.slot.updateMany({
          where: { id: currentBooking.slotId, status: SlotStatus.BOOKED },
          data: { status: SlotStatus.OPEN },
        });
        await transaction.booking.update({
          where: { id: currentBooking.id },
          data: {
            slotId: request.proposedSlotId,
            startsAt: proposedSlot.startsAt,
            endsAt: proposedSlot.endsAt,
            version: { increment: 1 },
          },
        });
        const accepted = await transaction.scheduleChangeRequest.update({
          where: { id: request.id },
          data: {
            status: ScheduleChangeStatus.ACCEPTED,
            respondedBy: userId,
            respondedAt: now,
          },
        });
        return this.project(accepted);
      },
    });
    return result.value;
  }

  private async expireStale(): Promise<void> {
    const now = new Date();
    const stale = await this.prisma.scheduleChangeRequest.findMany({
      where: { status: ScheduleChangeStatus.PROPOSED, expiresAt: { lte: now } },
      select: { id: true, proposedSlotId: true },
      take: 100,
    });
    for (const request of stale) {
      await this.prisma.$transaction(async (transaction) => {
        const expired = await transaction.scheduleChangeRequest.updateMany({
          where: {
            id: request.id,
            status: ScheduleChangeStatus.PROPOSED,
            expiresAt: { lte: now },
          },
          data: { status: ScheduleChangeStatus.EXPIRED, respondedAt: now },
        });
        if (expired.count === 1)
          await transaction.slot.updateMany({
            where: { id: request.proposedSlotId, status: SlotStatus.HELD },
            data: { status: SlotStatus.OPEN },
          });
      });
    }
  }

  private async authorizedBooking(
    userId: string,
    roles: string[],
    bookingId: string,
  ): Promise<BookingRecord> {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking)
      throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found' });
    const trainer = roles.includes('trainer')
      ? await this.prisma.trainerProfile.findFirst({ where: { userId, deletedAt: null } })
      : null;
    if (
      booking.clientId !== userId &&
      booking.trainerProfileId !== trainer?.id &&
      !roles.includes('admin')
    )
      throw new ForbiddenException({
        code: 'BOOKING_FORBIDDEN',
        message: 'Action is not authorized',
      });
    return booking;
  }

  private project(request: {
    id: string;
    bookingId: string;
    proposedSlotId: string;
    requestedBy: string;
    respondedBy: string | null;
    status: ScheduleChangeStatus;
    message: string | null;
    expiresAt: Date;
    respondedAt: Date | null;
    createdAt: Date;
  }): object {
    return {
      id: request.id,
      booking_id: request.bookingId,
      proposed_slot_id: request.proposedSlotId,
      requested_by: request.requestedBy,
      responded_by: request.respondedBy,
      status: request.status.toLowerCase(),
      message: request.message,
      expires_at: request.expiresAt.toISOString(),
      responded_at: request.respondedAt?.toISOString() ?? null,
      created_at: request.createdAt.toISOString(),
    };
  }
}
