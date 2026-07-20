import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  BookingStatus,
  EngagementStatus,
  HoldStatus,
  PackageEnrollmentStatus,
  PaymentStatus,
  Prisma,
  SlotStatus,
} from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import type { CreatePaymentOrderDto, SandboxWebhookDto } from './dto/marketplace.dto';
import { PackageService } from './package.service';

@Injectable()
export class PaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly packages: PackageService,
  ) {}

  async createOrder(userId: string, input: CreatePaymentOrderDto, key: string): Promise<object> {
    await this.packages.expireStale();
    const scopedKey = createHash('sha256').update(`${userId}:${key}`).digest('hex');
    const existing = await this.prisma.paymentOrder.findUnique({
      where: { idempotencyKey: scopedKey },
    });
    if (existing) {
      const sameTarget = input.enrollment_id
        ? existing.enrollmentId === input.enrollment_id
        : existing.bookingId === input.booking_id;
      if (!sameTarget)
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED',
          message: 'The idempotency key was already used with a different payment target',
        });
      return this.project(existing);
    }
    if (Boolean(input.booking_id) === Boolean(input.enrollment_id))
      throw new ConflictException({
        code: 'PAYMENT_TARGET_REQUIRED',
        message: 'Provide exactly one booking or package enrollment',
      });
    const enrollment = input.enrollment_id
      ? await this.prisma.packageEnrollment.findFirst({
          where: {
            id: input.enrollment_id,
            clientId: userId,
            status: PackageEnrollmentStatus.PENDING_PAYMENT,
            holdExpiresAt: { gt: new Date() },
          },
        })
      : null;
    const booking = enrollment
      ? await this.prisma.booking.findFirst({
          where: { enrollmentId: enrollment.id, clientId: userId },
          orderBy: [{ weekIndex: 'asc' }, { dayOrdinal: 'asc' }],
        })
      : await this.prisma.booking.findFirst({
          where: { id: input.booking_id, clientId: userId, status: BookingStatus.PENDING_PAYMENT },
        });
    if (!booking || (input.enrollment_id && !enrollment))
      throw new ConflictException({
        code: input.enrollment_id ? 'PACKAGE_NOT_PAYABLE' : 'BOOKING_NOT_PAYABLE',
        message: 'The selected purchase is not payable',
      });
    let order;
    try {
      order = await this.prisma.paymentOrder.create({
        data: {
          bookingId: booking.id,
          enrollmentId: enrollment?.id,
          provider: 'sandbox',
          providerOrderId: `sandbox_${crypto.randomUUID()}`,
          amountPaise: enrollment?.totalPricePaise ?? booking.pricePaise,
          currency: enrollment?.currency ?? booking.currency,
          idempotencyKey: scopedKey,
        },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002')
        throw error;
      order = await this.prisma.paymentOrder.findUniqueOrThrow({
        where: { idempotencyKey: scopedKey },
      });
    }
    return this.project(order);
  }

  async webhook(input: SandboxWebhookDto, signature: string | undefined): Promise<object> {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET ?? 'local-sandbox-webhook-secret';
    const raw = JSON.stringify(input);
    const expected = createHmac('sha256', secret).update(raw).digest('hex');
    const valid =
      signature?.length === expected.length &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    if (!valid)
      throw new UnauthorizedException({
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Invalid signature',
      });
    const duplicate = await this.prisma.providerEvent.findUnique({
      where: { provider_providerEventId: { provider: 'sandbox', providerEventId: input.event_id } },
    });
    if (duplicate) return { accepted: true, duplicate: true };
    const order = await this.prisma.paymentOrder.findUnique({
      where: { providerOrderId: input.provider_order_id },
    });
    if (!order)
      throw new NotFoundException({ code: 'PAYMENT_ORDER_NOT_FOUND', message: 'Order not found' });
    if (input.event_type !== 'payment.captured') return this.recordNonCapture(order.id, input, raw);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.providerEvent.create({
        data: {
          provider: 'sandbox',
          providerEventId: input.event_id,
          eventType: input.event_type,
          payloadHash: createHash('sha256').update(raw).digest('hex'),
          evidence: { provider_order_id: input.provider_order_id },
          processedAt: new Date(),
        },
      });
      const current = await transaction.paymentOrder.findUniqueOrThrow({ where: { id: order.id } });
      if (current.status === PaymentStatus.CAPTURED) return;
      const booking = await transaction.booking.findUniqueOrThrow({
        where: { id: current.bookingId },
      });
      const enrollment = current.enrollmentId
        ? await transaction.packageEnrollment.findUniqueOrThrow({
            where: { id: current.enrollmentId },
          })
        : null;
      if (
        booking.status !== BookingStatus.PENDING_PAYMENT ||
        (enrollment && enrollment.status !== PackageEnrollmentStatus.PENDING_PAYMENT)
      )
        throw new ConflictException({
          code: 'BOOKING_PAYMENT_STATE_CONFLICT',
          message: 'Booking state conflict',
        });
      const commissionBasisPoints = this.commissionBasisPoints(booking.pricePaise);
      const commission = Math.floor((current.amountPaise * commissionBasisPoints) / 10_000);
      const trainer = current.amountPaise - commission;
      const journal = await transaction.ledgerJournal.create({
        data: {
          referenceType: 'payment_capture',
          referenceId: current.id,
          idempotencyKey: `capture:${input.event_id}`,
          description: 'Sandbox payment captured',
          effectiveAt: new Date(),
        },
      });
      await transaction.ledgerEntry.createMany({
        data: [
          {
            journalId: journal.id,
            accountKey: 'provider_clearing',
            amountPaise: current.amountPaise,
          },
          {
            journalId: journal.id,
            accountKey: `trainer_payable:${booking.trainerProfileId}`,
            amountPaise: -trainer,
          },
          { journalId: journal.id, accountKey: 'platform_revenue', amountPaise: -commission },
        ],
      });
      await transaction.paymentOrder.update({
        where: { id: current.id },
        data: {
          status: PaymentStatus.CAPTURED,
          providerPaymentId: input.provider_payment_id,
          capturedAt: new Date(),
        },
      });
      const bookings = enrollment
        ? await transaction.booking.findMany({
            where: { enrollmentId: enrollment.id, status: BookingStatus.PENDING_PAYMENT },
          })
        : [booking];
      const confirmedAt = new Date();
      for (const item of bookings) {
        await transaction.booking.update({
          where: { id: item.id },
          data: {
            status: BookingStatus.CONFIRMED,
            confirmedAt,
            version: { increment: 1 },
          },
        });
        await transaction.bookingTransition.create({
          data: {
            bookingId: item.id,
            fromStatus: BookingStatus.PENDING_PAYMENT,
            toStatus: BookingStatus.CONFIRMED,
            reasonCode: 'payment_captured',
          },
        });
        await transaction.slot.update({
          where: { id: item.slotId },
          data: { status: SlotStatus.BOOKED },
        });
        await transaction.slotHold.update({
          where: { id: item.holdId },
          data: { status: HoldStatus.CONVERTED, convertedAt: confirmedAt },
        });
        await transaction.trainingSession.upsert({
          where: { bookingId: item.id },
          create: { bookingId: item.id },
          update: {},
        });
      }
      if (enrollment) {
        const slots = await transaction.slot.findMany({
          where: { id: { in: bookings.map((item) => item.slotId) } },
          orderBy: { startsAt: 'asc' },
        });
        const last = slots.at(-1);
        const engagement = await transaction.trainerClientEngagement.upsert({
          where: { enrollmentId: enrollment.id },
          create: {
            clientId: enrollment.clientId,
            trainerProfileId: enrollment.trainerProfileId,
            enrollmentId: enrollment.id,
            status: EngagementStatus.ACTIVE,
            startsAt: slots[0]?.startsAt ?? confirmedAt,
            endsAt: last?.endsAt ?? confirmedAt,
            activatedAt: confirmedAt,
          },
          update: { status: EngagementStatus.ACTIVE, endedAt: null, deletedAt: null },
        });
        await transaction.packageEnrollment.update({
          where: { id: enrollment.id },
          data: { status: PackageEnrollmentStatus.ACTIVE, confirmedAt },
        });
        const trainer = await transaction.trainerProfile.findUniqueOrThrow({
          where: { id: enrollment.trainerProfileId },
          select: { userId: true },
        });
        const conversation = await transaction.conversation.upsert({
          where: { engagementId: engagement.id },
          create: { engagementId: engagement.id },
          update: { status: 'ACTIVE', deletedAt: null },
        });
        await transaction.conversationParticipant.createMany({
          data: [
            { conversationId: conversation.id, userId: enrollment.clientId },
            { conversationId: conversation.id, userId: trainer.userId },
          ],
          skipDuplicates: true,
        });
        await transaction.notification.create({
          data: {
            userId: trainer.userId,
            category: 'NEW_CLIENT',
            title: 'You have a new client',
            body: 'A three-week coaching package was paid and confirmed.',
            resourceType: 'package_enrollment',
            resourceId: enrollment.id,
            idempotencyKey: `package-confirmed:${enrollment.id}:trainer`,
          },
        });
      }
      await transaction.notification.create({
        data: {
          userId: booking.clientId,
          category: enrollment ? 'PACKAGE_CONFIRMED' : 'BOOKING_CONFIRMED',
          title: enrollment ? 'Coaching package confirmed' : 'Booking confirmed',
          body: enrollment
            ? 'Your prepaid three-week training schedule is confirmed.'
            : 'Your GymBro session is confirmed.',
          resourceType: enrollment ? 'package_enrollment' : 'booking',
          resourceId: enrollment?.id ?? booking.id,
          idempotencyKey: enrollment
            ? `package-confirmed:${enrollment.id}:client`
            : `booking-confirmed:${booking.id}:client`,
        },
      });
    });
    return { accepted: true, duplicate: false };
  }

  async getOrder(userId: string, roles: string[], orderId: string): Promise<object> {
    const order = await this.prisma.paymentOrder.findUnique({ where: { id: orderId } });
    if (!order)
      throw new NotFoundException({ code: 'PAYMENT_ORDER_NOT_FOUND', message: 'Order not found' });
    const booking = await this.prisma.booking.findUniqueOrThrow({ where: { id: order.bookingId } });
    if (booking.clientId !== userId && !roles.includes('admin'))
      throw new ForbiddenException({
        code: 'PAYMENT_FORBIDDEN',
        message: 'Action is not authorized',
      });
    return this.project(order);
  }

  async sandboxCapture(userId: string, orderId: string, idempotencyKey: string): Promise<object> {
    if (process.env.NODE_ENV === 'production')
      throw new ForbiddenException({
        code: 'SANDBOX_CAPTURE_DISABLED',
        message: 'Sandbox capture is unavailable',
      });
    const order = await this.prisma.paymentOrder.findUnique({ where: { id: orderId } });
    if (!order)
      throw new NotFoundException({ code: 'PAYMENT_ORDER_NOT_FOUND', message: 'Order not found' });
    const booking = await this.prisma.booking.findFirst({
      where: { id: order.bookingId, clientId: userId },
    });
    if (!booking)
      throw new ForbiddenException({
        code: 'PAYMENT_FORBIDDEN',
        message: 'Action is not authorized',
      });
    const digest = createHash('sha256')
      .update(`${userId}:${orderId}:${idempotencyKey}`)
      .digest('hex');
    const eventId = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-a${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
    const input: SandboxWebhookDto = {
      event_id: eventId,
      event_type: 'payment.captured',
      provider_order_id: order.providerOrderId,
      provider_payment_id: `sandbox_payment_${eventId}`,
    };
    const signature = createHmac(
      'sha256',
      process.env.PAYMENT_WEBHOOK_SECRET ?? 'local-sandbox-webhook-secret',
    )
      .update(JSON.stringify(input))
      .digest('hex');
    await this.webhook(input, signature);
    return this.getOrder(userId, [], orderId);
  }

  private async recordNonCapture(
    orderId: string,
    input: SandboxWebhookDto,
    raw: string,
  ): Promise<object> {
    await this.prisma.providerEvent.create({
      data: {
        provider: 'sandbox',
        providerEventId: input.event_id,
        eventType: input.event_type,
        payloadHash: createHash('sha256').update(raw).digest('hex'),
        evidence: { order_id: orderId },
        processedAt: new Date(),
      },
    });
    return { accepted: true, duplicate: false };
  }

  async sessionToken(userId: string, roles: string[], sessionId: string): Promise<object> {
    const session = await this.prisma.trainingSession.findUnique({ where: { id: sessionId } });
    if (!session)
      throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Session not found' });
    const booking = await this.prisma.booking.findUniqueOrThrow({
      where: { id: session.bookingId },
    });
    const trainer = roles.includes('trainer')
      ? await this.prisma.trainerProfile.findFirst({ where: { userId } })
      : null;
    if (
      booking.clientId !== userId &&
      booking.trainerProfileId !== trainer?.id &&
      !roles.includes('admin')
    )
      throw new ForbiddenException({
        code: 'SESSION_FORBIDDEN',
        message: 'Action is not authorized',
      });
    return {
      provider: 'sandbox-video',
      room_id: session.providerRoomId ?? `room_${session.id}`,
      token: createHmac('sha256', process.env.VIDEO_TOKEN_SECRET ?? 'local-video-secret')
        .update(`${session.id}:${userId}:${Math.floor(Date.now() / 300_000)}`)
        .digest('hex'),
      expires_in_seconds: 300,
    };
  }

  private project(order: {
    id: string;
    bookingId: string;
    enrollmentId: string | null;
    providerOrderId: string;
    status: PaymentStatus;
    amountPaise: number;
    currency: string;
  }): object {
    return {
      id: order.id,
      booking_id: order.bookingId,
      enrollment_id: order.enrollmentId,
      provider: 'sandbox',
      provider_order_id: order.providerOrderId,
      status: order.status.toLowerCase(),
      amount_paise: order.amountPaise,
      currency: order.currency,
    };
  }

  private commissionBasisPoints(sessionPricePaise: number): number {
    if (sessionPricePaise <= 70_000) return 3_500;
    if (sessionPricePaise <= 150_000) return 3_000;
    return 2_000;
  }
}
