import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { HoldStatus, Prisma, SlotStatus } from '@prisma/client';
import { AuditService } from '@common/audit/audit.service';
import { IdempotencyService } from '@common/idempotency/idempotency.service';
import { PrismaService } from '@database/prisma.service';
import type {
  AvailabilityTemplateDto,
  GenerateSlotsDto,
  HoldSlotDto,
  ReplaceWeeklyAvailabilityDto,
} from './dto/marketplace.dto';
import { addPlainDays, assertTimeZone, zonedDateTimeToUtc } from './timezone';
import { assertClientScheduleAvailable } from './client-schedule';

@Injectable()
export class SchedulingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly audit: AuditService,
  ) {}

  async publicSlots(trainerId: string, from?: string, to?: string): Promise<object> {
    const start = from ? new Date(from) : new Date();
    const end = to ? new Date(to) : new Date(Date.now() + 30 * 86_400_000);
    const slots = await this.prisma.slot.findMany({
      where: {
        trainerProfileId: trainerId,
        status: SlotStatus.OPEN,
        startsAt: { gte: start, lte: end },
        deletedAt: null,
      },
      orderBy: { startsAt: 'asc' },
      take: 200,
    });
    return {
      data: slots.map((slot) => ({
        id: slot.id,
        starts_at: slot.startsAt.toISOString(),
        ends_at: slot.endsAt.toISOString(),
        status: 'open',
      })),
    };
  }

  async createTemplate(userId: string, input: AvailabilityTemplateDto): Promise<object> {
    if (input.end_minute <= input.start_minute)
      throw new ConflictException({ code: 'INVALID_TIME_RANGE', message: 'End must follow start' });
    const trainer = await this.trainerForUser(userId);
    const template = await this.prisma.availabilityTemplate.create({
      data: {
        trainerProfileId: trainer.id,
        timezone: input.timezone,
        weekday: input.weekday,
        startMinute: input.start_minute,
        endMinute: input.end_minute,
        slotMinutes: input.slot_minutes,
        bufferMinutes: input.buffer_minutes,
      },
    });
    return this.projectTemplate(template);
  }

  async weekly(userId: string): Promise<object> {
    const trainer = await this.trainerForUser(userId);
    const templates = await this.prisma.availabilityTemplate.findMany({
      where: { trainerProfileId: trainer.id, active: true, deletedAt: null },
      orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
    });
    return {
      trainer_id: trainer.id,
      timezone: templates[0]?.timezone ?? 'Asia/Kolkata',
      version: Math.max(0, ...templates.map((template) => template.version)),
      ranges: templates.map((template) => ({
        id: template.id,
        weekday: template.weekday,
        start_minute: template.startMinute,
        end_minute: template.endMinute,
        slot_minutes: template.slotMinutes,
        buffer_minutes: template.bufferMinutes,
      })),
    };
  }

  async replaceWeekly(
    userId: string,
    input: ReplaceWeeklyAvailabilityDto,
    key: string,
  ): Promise<object> {
    try {
      assertTimeZone(input.timezone);
    } catch {
      throw new BadRequestException({ code: 'INVALID_TIMEZONE', message: 'Invalid IANA timezone' });
    }
    const byWeekday = new Map<number, Array<{ start: number; end: number }>>();
    for (const range of input.ranges) {
      if (range.end_minute - range.start_minute < 60)
        throw new BadRequestException({
          code: 'AVAILABILITY_TOO_SHORT',
          message: 'Every availability range must fit a one-hour session',
        });
      const rows = byWeekday.get(range.weekday) ?? [];
      rows.push({ start: range.start_minute, end: range.end_minute });
      byWeekday.set(range.weekday, rows);
    }
    for (const rows of byWeekday.values()) {
      rows.sort((a, b) => a.start - b.start);
      if (rows.some((row, index) => index > 0 && row.start < rows[index - 1]!.end))
        throw new ConflictException({
          code: 'AVAILABILITY_OVERLAP',
          message: 'Availability ranges cannot overlap',
        });
    }
    const trainer = await this.trainerForUser(userId);
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'scheduling',
      operation: 'replace_weekly',
      key,
      payload: input,
      execute: async (transaction) => {
        const existing = await transaction.availabilityTemplate.findMany({
          where: { trainerProfileId: trainer.id, active: true, deletedAt: null },
        });
        const currentVersion = Math.max(0, ...existing.map((template) => template.version));
        if (input.version !== undefined && input.version !== currentVersion)
          throw new ConflictException({
            code: 'STALE_AVAILABILITY',
            message: 'Availability changed; refresh before saving',
          });
        const nextVersion = currentVersion + 1;
        const now = new Date();
        await transaction.availabilityTemplate.updateMany({
          where: { trainerProfileId: trainer.id, active: true, deletedAt: null },
          data: { active: false, deletedAt: now },
        });
        // Retire only future OPEN inventory. Active holds and paid bookings are
        // preserved; regenerated slots explicitly reopen only matching RETIRED
        // rows from the new template set.
        await transaction.slot.updateMany({
          where: {
            trainerProfileId: trainer.id,
            status: SlotStatus.OPEN,
            startsAt: { gt: now },
          },
          data: { status: SlotStatus.RETIRED },
        });
        if (input.ranges.length > 0)
          await transaction.availabilityTemplate.createMany({
            data: input.ranges.map((range) => ({
              trainerProfileId: trainer.id,
              timezone: input.timezone,
              weekday: range.weekday,
              startMinute: range.start_minute,
              endMinute: range.end_minute,
              slotMinutes: 60,
              bufferMinutes: input.buffer_minutes,
              version: nextVersion,
            })),
          });
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'availability.weekly_replaced',
            resourceType: 'trainer_profile',
            resourceId: trainer.id,
            outcome: 'SUCCESS',
            metadata: { version: nextVersion, range_count: input.ranges.length },
          },
          transaction,
        );
        return { trainer_id: trainer.id, version: nextVersion };
      },
    });
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 56 * 86_400_000);
    const generated = await this.generateForTrainer(trainer.id, start, end);
    return { ...result.value, ...generated, ...(await this.weekly(userId)) };
  }

  async updateTemplate(
    userId: string,
    templateId: string,
    input: AvailabilityTemplateDto,
  ): Promise<object> {
    const trainer = await this.trainerForUser(userId);
    const update = await this.prisma.availabilityTemplate.updateMany({
      where: { id: templateId, trainerProfileId: trainer.id, version: input.version },
      data: {
        timezone: input.timezone,
        weekday: input.weekday,
        startMinute: input.start_minute,
        endMinute: input.end_minute,
        slotMinutes: input.slot_minutes,
        bufferMinutes: input.buffer_minutes,
        version: { increment: 1 },
      },
    });
    if (update.count !== 1)
      throw new ConflictException({ code: 'STALE_AVAILABILITY', message: 'Availability changed' });
    return this.prisma.availabilityTemplate.findUniqueOrThrow({ where: { id: templateId } });
  }

  async generate(userId: string, input: GenerateSlotsDto): Promise<object> {
    const trainer = await this.trainerForUser(userId);
    const start = new Date(input.window_start);
    const end = new Date(input.window_end);
    if (end <= start || end.getTime() - start.getTime() > 60 * 86_400_000)
      throw new ConflictException({ code: 'INVALID_SLOT_WINDOW', message: 'Window is invalid' });
    return this.generateForTrainer(trainer.id, start, end);
  }

  private async generateForTrainer(
    trainerId: string,
    start: Date,
    end: Date,
  ): Promise<{ created: number; trainer_id: string }> {
    const templates = await this.prisma.availabilityTemplate.findMany({
      where: { trainerProfileId: trainerId, active: true, deletedAt: null },
    });
    const exceptions = await this.prisma.availabilityException.findMany({
      where: { trainerProfileId: trainerId, available: false, deletedAt: null },
    });
    let created = 0;
    for (
      let date = start.toISOString().slice(0, 10);
      date < end.toISOString().slice(0, 10);
      date = addPlainDays(date, 1)
    ) {
      const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
      for (const template of templates.filter((item) => item.weekday === weekday)) {
        for (
          let minute = template.startMinute;
          minute + template.slotMinutes <= template.endMinute;
          minute += template.slotMinutes + template.bufferMinutes
        ) {
          let startsAt: Date;
          try {
            startsAt = zonedDateTimeToUtc(date, minute, template.timezone);
          } catch {
            continue;
          }
          const endsAt = new Date(startsAt.getTime() + template.slotMinutes * 60_000);
          if (
            exceptions.some(
              (exception) => exception.startsAt < endsAt && exception.endsAt > startsAt,
            )
          )
            continue;
          const identity = { trainerProfileId: trainerId, startsAt, endsAt };
          const existing = await this.prisma.slot.findUnique({
            where: { trainerProfileId_startsAt_endsAt: identity },
          });
          if (existing) {
            if (existing.status === SlotStatus.RETIRED)
              await this.prisma.slot.update({
                where: { id: existing.id },
                data: {
                  status: SlotStatus.OPEN,
                  sourceVersion: template.version,
                  deletedAt: null,
                },
              });
            continue;
          }
          try {
            await this.prisma.slot.create({
              data: { ...identity, sourceVersion: template.version },
            });
            created += 1;
          } catch (error) {
            if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002')
              throw error;
          }
        }
      }
    }
    return { created, trainer_id: trainerId };
  }

  async hold(userId: string, input: HoldSlotDto, key: string): Promise<object> {
    const result = await this.idempotency.execute({
      actorId: userId,
      scope: 'scheduling',
      operation: 'hold_slot',
      key,
      payload: input,
      execute: async (transaction) => {
        const now = new Date();
        const expiredHolds = await transaction.slotHold.updateMany({
          where: { slotId: input.slot_id, status: HoldStatus.ACTIVE, expiresAt: { lte: now } },
          data: { status: HoldStatus.EXPIRED, releasedAt: now },
        });
        if (expiredHolds.count > 0) {
          const activeHold = await transaction.slotHold.findFirst({
            where: { slotId: input.slot_id, status: HoldStatus.ACTIVE, expiresAt: { gt: now } },
            select: { id: true },
          });
          if (!activeHold)
            await transaction.slot.updateMany({
              where: { id: input.slot_id, status: SlotStatus.HELD },
              data: { status: SlotStatus.OPEN },
            });
        }
        const slot = await transaction.slot.findUnique({ where: { id: input.slot_id } });
        if (!slot)
          throw new ConflictException({ code: 'SLOT_UNAVAILABLE', message: 'Slot is unavailable' });
        await assertClientScheduleAvailable(transaction, userId, [slot]);
        const claimed = await transaction.slot.updateMany({
          where: { id: input.slot_id, status: SlotStatus.OPEN, startsAt: { gt: now } },
          data: { status: SlotStatus.HELD },
        });
        if (claimed.count !== 1)
          throw new ConflictException({ code: 'SLOT_UNAVAILABLE', message: 'Slot is unavailable' });
        const hold = await transaction.slotHold.create({
          data: {
            slotId: input.slot_id,
            clientId: userId,
            idempotencyKey: key,
            expiresAt: new Date(now.getTime() + 10 * 60_000),
          },
        });
        await this.audit.write(
          {
            actorId: userId,
            actorType: 'USER',
            action: 'slot.held',
            resourceType: 'slot_hold',
            resourceId: hold.id,
            outcome: 'SUCCESS',
          },
          transaction,
        );
        return {
          id: hold.id,
          slot_id: hold.slotId,
          status: 'active',
          expires_at: hold.expiresAt.toISOString(),
        };
      },
    });
    return result.value;
  }

  private async trainerForUser(userId: string): Promise<{ id: string }> {
    const trainer = await this.prisma.trainerProfile.findFirst({
      where: { userId, status: 'APPROVED', deletedAt: null },
    });
    if (!trainer)
      throw new NotFoundException({ code: 'TRAINER_NOT_FOUND', message: 'Trainer not found' });
    return trainer;
  }

  private projectTemplate(template: {
    id: string;
    timezone: string;
    weekday: number;
    startMinute: number;
    endMinute: number;
    version: number;
  }): object {
    return {
      id: template.id,
      timezone: template.timezone,
      weekday: template.weekday,
      start_minute: template.startMinute,
      end_minute: template.endMinute,
      version: template.version,
    };
  }
}
