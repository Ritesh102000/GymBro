import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@database/prisma.service';
import type {
  CreateConversationDto,
  ReportMessageDto,
  SendMessageDto,
} from './dto/communication.dto';
import { evaluateContactPolicy } from './contact-policy';

@Injectable()
export class CommunicationService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, roles: string[], input: CreateConversationDto): Promise<object> {
    const booking = await this.prisma.booking.findUnique({ where: { id: input.booking_id } });
    if (!booking)
      throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found' });
    const trainer = await this.prisma.trainerProfile.findUniqueOrThrow({
      where: { id: booking.trainerProfileId },
    });
    if (booking.clientId !== userId && trainer.userId !== userId && !roles.includes('admin'))
      throw new ForbiddenException({
        code: 'CONVERSATION_FORBIDDEN',
        message: 'Action is not authorized',
      });
    const existing = await this.prisma.conversation.findFirst({
      where: { bookingId: booking.id, deletedAt: null },
    });
    if (existing) return this.projectConversation(existing);
    const conversation = await this.prisma.conversation.create({
      data: { bookingId: booking.id },
    });
    await this.prisma.conversationParticipant.createMany({
      data: [
        { conversationId: conversation.id, userId: booking.clientId },
        { conversationId: conversation.id, userId: trainer.userId },
      ],
      skipDuplicates: true,
    });
    return this.projectConversation(conversation);
  }

  async list(userId: string): Promise<object> {
    const participants = await this.prisma.conversationParticipant.findMany({
      where: { userId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
    });
    const conversations = await this.prisma.conversation.findMany({
      where: { id: { in: participants.map((item) => item.conversationId) }, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
    });
    const peers = await this.prisma.conversationParticipant.findMany({
      where: {
        conversationId: { in: conversations.map((conversation) => conversation.id) },
        userId: { not: userId },
        deletedAt: null,
      },
    });
    const peerUsers = await this.prisma.user.findMany({
      where: { id: { in: peers.map((peer) => peer.userId) }, deletedAt: null },
      include: { profile: true },
    });
    const peerNameByUser = new Map(
      peerUsers.map((peer) => [peer.id, peer.profile?.displayName ?? 'GymBro member']),
    );
    const lastMessages = await Promise.all(
      conversations.map((conversation) =>
        this.prisma.message.findFirst({
          where: { conversationId: conversation.id, deletedAt: null },
          orderBy: { createdAt: 'desc' },
          select: { body: true, createdAt: true },
        }),
      ),
    );
    return {
      data: conversations.map((conversation, index) => ({
        ...this.projectConversation(conversation),
        peer:
          peerNameByUser.get(
            peers.find((peer) => peer.conversationId === conversation.id)?.userId ?? '',
          ) ?? 'GymBro member',
        last_message: lastMessages[index]?.body ?? null,
        last_message_at: lastMessages[index]?.createdAt.toISOString() ?? null,
      })),
    };
  }

  async messages(userId: string, conversationId: string, before?: string): Promise<object> {
    await this.assertParticipant(userId, conversationId);
    const data = await this.prisma.message.findMany({
      where: {
        conversationId,
        deletedAt: null,
        ...(before ? { createdAt: { lt: new Date(before) } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { data: data.reverse().map((message) => this.projectMessage(message)) };
  }

  async send(userId: string, conversationId: string, input: SendMessageDto): Promise<object> {
    await this.assertParticipant(userId, conversationId);
    const policy = evaluateContactPolicy(input.body);
    if (!policy.allowed)
      throw new BadRequestException({
        code: 'CONTACT_SHARING_BLOCKED',
        message: 'Keep communication inside GymBro',
        category: policy.category,
      });
    const existing = await this.prisma.message.findUnique({
      where: {
        senderId_clientMessageId: { senderId: userId, clientMessageId: input.client_message_id },
      },
    });
    if (existing) return this.projectMessage(existing);
    const message = await this.prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        clientMessageId: input.client_message_id,
        body: input.body.trim(),
        replyToId: input.reply_to_id,
        attachmentMediaIds: input.attachment_media_ids ?? [],
      },
    });
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    return this.projectMessage(message);
  }

  async acknowledge(userId: string, conversationId: string): Promise<object> {
    await this.assertParticipant(userId, conversationId);
    const now = new Date();
    await this.prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadAt: now },
    });
    return { conversation_id: conversationId, read_at: now.toISOString() };
  }

  async report(userId: string, messageId: string, input: ReportMessageDto): Promise<object> {
    const message = await this.prisma.message.findUnique({ where: { id: messageId } });
    if (!message)
      throw new NotFoundException({ code: 'MESSAGE_NOT_FOUND', message: 'Message not found' });
    await this.assertParticipant(userId, message.conversationId);
    const report = await this.prisma.messageReport.upsert({
      where: { messageId_reporterId: { messageId, reporterId: userId } },
      create: { messageId, reporterId: userId, reasonCode: input.reason_code, notes: input.notes },
      update: {},
    });
    return { id: report.id, status: report.status.toLowerCase() };
  }

  async isParticipant(userId: string, conversationId: string): Promise<boolean> {
    return Boolean(
      await this.prisma.conversationParticipant.findFirst({
        where: { userId, conversationId, deletedAt: null },
      }),
    );
  }

  private async assertParticipant(userId: string, conversationId: string): Promise<void> {
    if (!(await this.isParticipant(userId, conversationId)))
      throw new ForbiddenException({
        code: 'CONVERSATION_FORBIDDEN',
        message: 'Action is not authorized',
      });
  }

  private projectConversation(value: {
    id: string;
    bookingId: string | null;
    engagementId?: string | null;
    status: string;
    updatedAt: Date;
  }): object {
    return {
      id: value.id,
      booking_id: value.bookingId,
      engagement_id: value.engagementId ?? null,
      status: value.status.toLowerCase(),
      updated_at: value.updatedAt.toISOString(),
    };
  }

  private projectMessage(value: {
    id: string;
    conversationId: string;
    senderId: string;
    clientMessageId: string;
    body: string;
    status: string;
    attachmentMediaIds: string[];
    createdAt: Date;
  }): object {
    return {
      id: value.id,
      conversation_id: value.conversationId,
      sender_id: value.senderId,
      client_message_id: value.clientMessageId,
      body: value.body,
      status: value.status.toLowerCase(),
      attachment_media_ids: value.attachmentMediaIds,
      created_at: value.createdAt.toISOString(),
    };
  }
}
