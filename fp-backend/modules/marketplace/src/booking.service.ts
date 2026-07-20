import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, HoldStatus, SlotStatus } from '@prisma/client';
import { AuditService } from '@common/audit/audit.service';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { PrismaService } from '@database/prisma.service';
import type { CancelBookingDto, CreateBookingDto } from './dto/marketplace.dto';
import { canTransition } from './booking-state';
import { assertClientScheduleAvailable } from './client-schedule';

@Injectable()
export class BookingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly audit: AuditService,
  ) {}

  async create(userId: string, input: CreateBookingDto, key: string): Promise<object> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'bookings',
      operation: 'create',
      key,
      payload: input,
      execute: async (transaction) => {
        const hold = await transaction.slotHold.findFirst({
          where: { id: input.hold_id, clientId: userId, status: HoldStatus.ACTIVE },
        });
        if (!hold || hold.expiresAt <= new Date())
          throw new ConflictException({ code: 'HOLD_EXPIRED', message: 'Slot hold expired' });
        const slot = await transaction.slot.findUniqueOrThrow({ where: { id: hold.slotId } });
        const trainer = await transaction.trainerProfile.findUniqueOrThrow({
          where: { id: slot.trainerProfileId },
        });
        await assertClientScheduleAvailable(transaction, userId, [slot]);
        const booking = await transaction.booking.create({
          data: {
            clientId: userId,
            trainerProfileId: trainer.id,
            slotId: slot.id,
            holdId: hold.id,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            pricePaise: trainer.hourlyRatePaise,
            policyVersion: 'marketplace-2026-01',
          },
        });
        await transaction.slotHold.update({
          where: { id: hold.id },
          data: { status: HoldStatus.CONVERTED, convertedAt: new Date() },
        });
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'booking.created',
            resourceType: 'booking',
            resourceId: booking.id,
            outcome: 'SUCCESS',
          },
          transaction,
        );
        return this.project(booking);
      },
    });
    return result.value;
  }

  async list(userId: string, roles: string[]): Promise<object> {
    const trainer = roles.includes('trainer')
      ? await this.prisma.trainerProfile.findFirst({ where: { userId } })
      : null;
    const data = await this.prisma.booking.findMany({
      where: trainer ? { trainerProfileId: trainer.id } : { clientId: userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { data: data.map((booking) => this.project(booking)) };
  }

  async detail(userId: string, roles: string[], id: string): Promise<object> {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking)
      throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found' });
    const trainer = roles.includes('trainer')
      ? await this.prisma.trainerProfile.findFirst({ where: { userId } })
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
    return this.project(booking);
  }

  async cancel(userId: string, id: string, input: CancelBookingDto, key: string): Promise<object> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'bookings',
      operation: `cancel:${id}`,
      key,
      payload: input,
      execute: async (transaction) => {
        const booking = await transaction.booking.findFirst({ where: { id, clientId: userId } });
        if (!booking)
          throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found' });
        if (!canTransition(booking.status, BookingStatus.CANCELED))
          throw new ConflictException({
            code: 'INVALID_BOOKING_STATE',
            message: 'Booking cannot be canceled',
          });
        const now = new Date();
        const updated = await transaction.booking.update({
          where: { id },
          data: {
            status: BookingStatus.CANCELED,
            cancellationCode: input.reason_code,
            canceledAt: now,
            version: { increment: 1 },
          },
        });
        await transaction.bookingTransition.create({
          data: {
            bookingId: id,
            fromStatus: booking.status,
            toStatus: BookingStatus.CANCELED,
            actorId: userId,
            reasonCode: input.reason_code,
          },
        });
        await transaction.slot.updateMany({
          where: { id: booking.slotId, status: { in: [SlotStatus.HELD, SlotStatus.BOOKED] } },
          data: { status: SlotStatus.OPEN },
        });
        return this.project(updated);
      },
    });
    return result.value;
  }

  private project(booking: {
    id: string;
    clientId: string;
    trainerProfileId: string;
    slotId: string;
    status: BookingStatus;
    pricePaise: number;
    currency: string;
    startsAt: Date;
    endsAt: Date;
    version: number;
    createdAt: Date;
  }): object {
    return {
      id: booking.id,
      client_id: booking.clientId,
      trainer_id: booking.trainerProfileId,
      slot_id: booking.slotId,
      status: booking.status.toLowerCase(),
      price_paise: booking.pricePaise,
      currency: booking.currency,
      starts_at: booking.startsAt.toISOString(),
      ends_at: booking.endsAt.toISOString(),
      version: booking.version,
      created_at: booking.createdAt.toISOString(),
    };
  }
}
