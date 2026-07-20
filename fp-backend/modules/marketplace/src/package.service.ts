import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BookingStatus,
  HoldStatus,
  PackageEnrollmentStatus,
  SlotStatus,
  type Prisma,
} from '@prisma/client';
import { AuditService } from '@common/audit/audit.service';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { PrismaService } from '@database/prisma.service';
import type { RecurringPackageDto } from './dto/marketplace.dto';
import {
  PACKAGE_HOLD_MINUTES,
  PACKAGE_POLICY_VERSION,
  PACKAGE_WEEKS,
  SESSION_MINUTES,
  packageTotalPaise,
  rangeStartMinutes,
  recurringDate,
  targetSchedule,
  validatePackageStart,
} from './recurring-package.policy';
import { addPlainDays, toZonedSlot } from './timezone';
import { assertClientScheduleAvailable } from './client-schedule';

type ResolvedSession = {
  slotId: string;
  startsAt: Date;
  endsAt: Date;
  weekIndex: number;
  dayOrdinal: number;
  weekday: number;
  startMinute: number;
};

@Injectable()
export class PackageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly audit: AuditService,
  ) {}

  async recurringOptions(idOrSlug: string, startDate: string): Promise<object> {
    const { trainer, timezone } = await this.trainerAndTimezone(idOrSlug);
    try {
      validatePackageStart(startDate);
      const templates = await this.prisma.availabilityTemplate.findMany({
        where: { trainerProfileId: trainer.id, active: true, deletedAt: null, slotMinutes: 60 },
        orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
      });
      const candidates = templates.flatMap((template) =>
        rangeStartMinutes(template.startMinute, template.endMinute, template.bufferMinutes).map(
          (startMinute) => ({ weekday: template.weekday, startMinute }),
        ),
      );
      const inventory = await this.recurringSlotInventory(trainer.id, timezone, startDate);
      const now = new Date();
      const distinct = new Map<string, { weekday: number; start_minute: number }>();
      for (const candidate of candidates) {
        const key = `${candidate.weekday}:${candidate.startMinute}`;
        distinct.set(key, { weekday: candidate.weekday, start_minute: candidate.startMinute });
      }
      const options = [...distinct.values()].map((selection) => {
        const occurrences = Array.from({ length: PACKAGE_WEEKS }, (_, weekIndex) => {
          const date = recurringDate(startDate, selection.weekday, weekIndex);
          const slot = inventory.get(`${date}:${selection.start_minute}`);
          return {
            date,
            status:
              slot?.status === SlotStatus.OPEN && slot.startsAt > now
                ? 'available'
                : slot?.status === SlotStatus.BOOKED
                  ? 'booked'
                  : slot?.status === SlotStatus.HELD
                    ? 'held'
                    : 'unavailable',
          };
        });
        return {
          ...selection,
          available: occurrences.every((occurrence) => occurrence.status === 'available'),
          occurrences,
        };
      });
      return {
        trainer_id: trainer.id,
        trainer_slug: trainer.slug,
        timezone,
        start_date: startDate,
        weeks: PACKAGE_WEEKS,
        session_minutes: SESSION_MINUTES,
        min_days_per_week: 3,
        max_days_per_week: 6,
        session_price_paise: trainer.hourlyRatePaise,
        currency: 'INR',
        options,
      };
    } catch (error) {
      throw this.policyError(error);
    }
  }

  async quote(input: RecurringPackageDto): Promise<object> {
    const resolved = await this.resolve(input);
    return this.projectQuote(resolved);
  }

  async create(userId: string, input: RecurringPackageDto, key: string): Promise<object> {
    await this.expireStale();
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'packages',
      operation: 'create_recurring',
      key,
      payload: input,
      execute: async (transaction) => {
        // Resolve only for a new idempotent execution. Replays must return the
        // original response even after those slots have become HELD/BOOKED.
        const resolved = await this.resolve(input);
        const now = new Date();
        const holdExpiresAt = new Date(now.getTime() + PACKAGE_HOLD_MINUTES * 60_000);
        await assertClientScheduleAvailable(transaction, userId, resolved.sessions);
        const enrollment = await transaction.packageEnrollment.create({
          data: {
            clientId: userId,
            trainerProfileId: resolved.trainer.id,
            status: PackageEnrollmentStatus.PENDING_PAYMENT,
            timezone: resolved.timezone,
            startsOn: new Date(`${resolved.startDate}T00:00:00.000Z`),
            daysPerWeek: input.selections.length,
            sessionCount: resolved.sessions.length,
            sessionPricePaise: resolved.trainer.hourlyRatePaise,
            totalPricePaise: resolved.totalPricePaise,
            schedule: input.selections as unknown as Prisma.InputJsonValue,
            policyVersion: PACKAGE_POLICY_VERSION,
            idempotencyKey: createHash('sha256').update(`${userId}:${key}`).digest('hex'),
            holdExpiresAt,
          },
        });
        const bookings = [];
        for (const session of resolved.sessions) {
          const claimed = await transaction.slot.updateMany({
            where: { id: session.slotId, status: SlotStatus.OPEN, startsAt: { gt: now } },
            data: { status: SlotStatus.HELD },
          });
          if (claimed.count !== 1)
            throw new ConflictException({
              code: 'PACKAGE_SLOT_UNAVAILABLE',
              message: 'One or more recurring slots are no longer available',
            });
          const hold = await transaction.slotHold.create({
            data: {
              slotId: session.slotId,
              clientId: userId,
              enrollmentId: enrollment.id,
              status: HoldStatus.ACTIVE,
              idempotencyKey: `${key.slice(0, 96)}:${session.weekIndex}:${session.dayOrdinal}`,
              expiresAt: holdExpiresAt,
            },
          });
          const booking = await transaction.booking.create({
            data: {
              clientId: userId,
              trainerProfileId: resolved.trainer.id,
              slotId: session.slotId,
              holdId: hold.id,
              startsAt: session.startsAt,
              endsAt: session.endsAt,
              enrollmentId: enrollment.id,
              weekIndex: session.weekIndex,
              dayOrdinal: session.dayOrdinal,
              status: BookingStatus.PENDING_PAYMENT,
              pricePaise: resolved.trainer.hourlyRatePaise,
              policyVersion: PACKAGE_POLICY_VERSION,
            },
          });
          bookings.push({ ...booking, startsAt: session.startsAt, endsAt: session.endsAt });
        }
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'package.enrollment_created',
            resourceType: 'package_enrollment',
            resourceId: enrollment.id,
            outcome: 'SUCCESS',
            metadata: {
              weeks: PACKAGE_WEEKS,
              days_per_week: input.selections.length,
              session_count: resolved.sessions.length,
              total_price_paise: resolved.totalPricePaise,
            },
          },
          transaction,
        );
        return this.projectEnrollment(enrollment, bookings);
      },
    });
    return result.value;
  }

  async list(userId: string, roles: string[]): Promise<object> {
    await this.expireStale();
    const trainer = roles.includes('trainer')
      ? await this.prisma.trainerProfile.findFirst({ where: { userId, deletedAt: null } })
      : null;
    const enrollments = await this.prisma.packageEnrollment.findMany({
      where: trainer
        ? { trainerProfileId: trainer.id, deletedAt: null }
        : { clientId: userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const bookings = await this.prisma.booking.findMany({
      where: { enrollmentId: { in: enrollments.map((item) => item.id) }, deletedAt: null },
      orderBy: [{ weekIndex: 'asc' }, { dayOrdinal: 'asc' }],
    });
    const slots = await this.prisma.slot.findMany({
      where: { id: { in: bookings.map((booking) => booking.slotId) } },
    });
    const slotById = new Map(slots.map((slot) => [slot.id, slot]));
    return {
      data: enrollments.map((enrollment) =>
        this.projectEnrollment(
          enrollment,
          bookings
            .filter((booking) => booking.enrollmentId === enrollment.id)
            .map((booking) => ({
              ...booking,
              startsAt: slotById.get(booking.slotId)?.startsAt,
              endsAt: slotById.get(booking.slotId)?.endsAt,
            })),
        ),
      ),
    };
  }

  async clients(userId: string): Promise<object> {
    const trainer = await this.prisma.trainerProfile.findFirst({
      where: { userId, status: 'APPROVED', deletedAt: null },
    });
    if (!trainer)
      throw new ForbiddenException({ code: 'TRAINER_REQUIRED', message: 'Trainer role required' });
    const engagements = await this.prisma.trainerClientEngagement.findMany({
      where: { trainerProfileId: trainer.id, deletedAt: null },
      orderBy: { activatedAt: 'desc' },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: engagements.map((engagement) => engagement.clientId) } },
      include: { profile: true },
    });
    const byId = new Map(users.map((user) => [user.id, user]));
    return {
      data: engagements.map((engagement) => ({
        id: engagement.id,
        client_id: engagement.clientId,
        name: byId.get(engagement.clientId)?.profile?.displayName ?? 'GymBro client',
        status: engagement.status.toLowerCase(),
        enrollment_id: engagement.enrollmentId,
        starts_at: engagement.startsAt.toISOString(),
        ends_at: engagement.endsAt.toISOString(),
      })),
    };
  }

  async expireStale(): Promise<number> {
    const now = new Date();
    const stale = await this.prisma.packageEnrollment.findMany({
      where: {
        status: PackageEnrollmentStatus.PENDING_PAYMENT,
        holdExpiresAt: { lte: now },
        deletedAt: null,
      },
      select: { id: true },
      take: 100,
    });
    let expired = 0;
    for (const item of stale) {
      const changed = await this.prisma.$transaction(async (transaction) => {
        const enrollment = await transaction.packageEnrollment.updateMany({
          where: {
            id: item.id,
            status: PackageEnrollmentStatus.PENDING_PAYMENT,
            holdExpiresAt: { lte: now },
          },
          data: { status: PackageEnrollmentStatus.EXPIRED },
        });
        if (enrollment.count !== 1) return false;
        const holds = await transaction.slotHold.findMany({
          where: { enrollmentId: item.id, status: HoldStatus.ACTIVE },
          select: { id: true, slotId: true },
        });
        await transaction.slotHold.updateMany({
          where: { enrollmentId: item.id, status: HoldStatus.ACTIVE },
          data: { status: HoldStatus.EXPIRED, releasedAt: now },
        });
        await transaction.booking.updateMany({
          where: { enrollmentId: item.id, status: BookingStatus.PENDING_PAYMENT },
          data: { status: BookingStatus.CANCELED },
        });
        await transaction.slot.updateMany({
          where: { id: { in: holds.map((hold) => hold.slotId) }, status: SlotStatus.HELD },
          data: { status: SlotStatus.OPEN },
        });
        return true;
      });
      if (changed) expired += 1;
    }
    return expired;
  }

  private async resolve(input: RecurringPackageDto): Promise<{
    trainer: { id: string; slug: string | null; hourlyRatePaise: number };
    timezone: string;
    startDate: string;
    sessions: ResolvedSession[];
    totalPricePaise: number;
  }> {
    try {
      const startDate = this.packageStartDate(input);
      const { trainer, timezone } = await this.trainerAndTimezone(input.trainer_id);
      const schedule = targetSchedule(startDate, input.selections);
      const available = await this.availableSlotMap(trainer.id, timezone, startDate);
      const sessions = schedule.map((target) => {
        const slot = available.get(`${target.date}:${target.startMinute}`);
        if (!slot)
          throw new ConflictException({
            code: 'PACKAGE_SLOT_UNAVAILABLE',
            message: `The ${target.date} recurring time is unavailable`,
          });
        return {
          slotId: slot.id,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          weekIndex: target.weekIndex,
          dayOrdinal: target.dayOrdinal,
          weekday: target.weekday,
          startMinute: target.startMinute,
        };
      });
      return {
        trainer,
        timezone,
        startDate,
        sessions,
        totalPricePaise: packageTotalPaise(trainer.hourlyRatePaise, input.selections.length),
      };
    } catch (error) {
      if (error instanceof ConflictException || error instanceof NotFoundException) throw error;
      throw this.policyError(error);
    }
  }

  private async trainerAndTimezone(idOrSlug: string): Promise<{
    trainer: { id: string; slug: string | null; hourlyRatePaise: number };
    timezone: string;
  }> {
    const byId = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    const trainer = await this.prisma.trainerProfile.findFirst({
      where: {
        ...(byId ? { id: idOrSlug } : { slug: idOrSlug }),
        status: 'APPROVED',
        isVisible: true,
        deletedAt: null,
      },
      select: { id: true, slug: true, hourlyRatePaise: true },
    });
    if (!trainer)
      throw new NotFoundException({ code: 'TRAINER_NOT_FOUND', message: 'Trainer not found' });
    const template = await this.prisma.availabilityTemplate.findFirst({
      where: { trainerProfileId: trainer.id, active: true, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
    });
    return { trainer, timezone: template?.timezone ?? 'Asia/Kolkata' };
  }

  private async availableSlotMap(
    trainerId: string,
    timezone: string,
    weekStart: string,
  ): Promise<Map<string, { id: string; startsAt: Date; endsAt: Date }>> {
    const start = new Date(`${addPlainDays(weekStart, -1)}T00:00:00.000Z`);
    const end = new Date(`${addPlainDays(weekStart, 22)}T23:59:59.999Z`);
    const slots = await this.prisma.slot.findMany({
      where: {
        trainerProfileId: trainerId,
        status: SlotStatus.OPEN,
        startsAt: { gte: start, lte: end },
        deletedAt: null,
      },
      orderBy: { startsAt: 'asc' },
    });
    return new Map(
      slots
        .filter(
          (slot) =>
            slot.startsAt > new Date() &&
            slot.endsAt.getTime() - slot.startsAt.getTime() === 60 * 60_000,
        )
        .map((slot) => {
          const local = toZonedSlot(slot.startsAt, timezone);
          return [`${local.date}:${local.startMinute}`, slot] as const;
        }),
    );
  }

  private async recurringSlotInventory(
    trainerId: string,
    timezone: string,
    weekStart: string,
  ): Promise<Map<string, { status: SlotStatus; startsAt: Date }>> {
    const start = new Date(`${addPlainDays(weekStart, -1)}T00:00:00.000Z`);
    const end = new Date(`${addPlainDays(weekStart, 22)}T23:59:59.999Z`);
    const slots = await this.prisma.slot.findMany({
      where: {
        trainerProfileId: trainerId,
        startsAt: { gte: start, lte: end },
        deletedAt: null,
      },
      orderBy: { startsAt: 'asc' },
    });
    return new Map(
      slots
        .filter((slot) => slot.endsAt.getTime() - slot.startsAt.getTime() === 60 * 60_000)
        .map((slot) => {
          const local = toZonedSlot(slot.startsAt, timezone);
          return [
            `${local.date}:${local.startMinute}`,
            { status: slot.status, startsAt: slot.startsAt },
          ] as const;
        }),
    );
  }

  private projectQuote(resolved: {
    trainer: { id: string; hourlyRatePaise: number };
    timezone: string;
    startDate: string;
    sessions: ResolvedSession[];
    totalPricePaise: number;
  }): object {
    return {
      trainer_id: resolved.trainer.id,
      timezone: resolved.timezone,
      start_date: resolved.startDate,
      weeks: PACKAGE_WEEKS,
      days_per_week: resolved.sessions.length / PACKAGE_WEEKS,
      session_count: resolved.sessions.length,
      session_minutes: SESSION_MINUTES,
      session_price_paise: resolved.trainer.hourlyRatePaise,
      total_price_paise: resolved.totalPricePaise,
      currency: 'INR',
      payment_timing: 'upfront',
      sessions: resolved.sessions.map((session) => ({
        slot_id: session.slotId,
        week_index: session.weekIndex,
        weekday: session.weekday,
        starts_at: session.startsAt.toISOString(),
        ends_at: session.endsAt.toISOString(),
      })),
    };
  }

  private projectEnrollment(
    enrollment: {
      id: string;
      trainerProfileId: string;
      clientId: string;
      status: PackageEnrollmentStatus;
      timezone: string;
      startsOn: Date;
      weeks: number;
      daysPerWeek: number;
      sessionCount: number;
      sessionPricePaise: number;
      totalPricePaise: number;
      currency: string;
      holdExpiresAt: Date;
      confirmedAt: Date | null;
    },
    bookings: Array<{
      id: string;
      slotId: string;
      status: BookingStatus;
      weekIndex: number | null;
      dayOrdinal: number | null;
      startsAt?: Date;
      endsAt?: Date;
    }>,
  ): object {
    return {
      id: enrollment.id,
      trainer_id: enrollment.trainerProfileId,
      client_id: enrollment.clientId,
      status: enrollment.status.toLowerCase(),
      timezone: enrollment.timezone,
      start_date: enrollment.startsOn.toISOString().slice(0, 10),
      weeks: enrollment.weeks,
      days_per_week: enrollment.daysPerWeek,
      session_count: enrollment.sessionCount,
      session_minutes: SESSION_MINUTES,
      session_price_paise: enrollment.sessionPricePaise,
      total_price_paise: enrollment.totalPricePaise,
      currency: enrollment.currency,
      payment_timing: 'upfront',
      hold_expires_at: enrollment.holdExpiresAt.toISOString(),
      confirmed_at: enrollment.confirmedAt?.toISOString() ?? null,
      bookings: bookings.map((booking) => ({
        id: booking.id,
        slot_id: booking.slotId,
        status: booking.status.toLowerCase(),
        week_index: booking.weekIndex,
        day_ordinal: booking.dayOrdinal,
        starts_at: booking.startsAt?.toISOString(),
        ends_at: booking.endsAt?.toISOString(),
      })),
    };
  }

  private policyError(error: unknown): BadRequestException {
    const code = error instanceof Error ? error.message : 'INVALID_PACKAGE';
    const messages: Record<string, string> = {
      INVALID_PACKAGE_START_DATE: 'Choose a valid package start date',
      PACKAGE_START_SUNDAY_NOT_ALLOWED: 'Package start date must be Monday through Saturday',
      PACKAGE_DAYS_OUT_OF_RANGE: 'Choose between 3 and 6 training days per week',
      PACKAGE_WEEKDAY_DUPLICATE: 'Choose only one time on each training day',
      PACKAGE_TRAINING_DAY_OUT_OF_RANGE: 'Training days must be Monday through Saturday',
    };
    return new BadRequestException({
      code,
      message: messages[code] ?? 'The recurring package selection is invalid',
    });
  }

  private packageStartDate(input: RecurringPackageDto): string {
    if (input.start_date && input.week_start && input.start_date !== input.week_start)
      throw new BadRequestException({
        code: 'PACKAGE_START_DATE_MISMATCH',
        message: 'Provide only one package start date',
      });
    const startDate = input.start_date ?? input.week_start ?? '';
    validatePackageStart(startDate);
    return startDate;
  }
}
