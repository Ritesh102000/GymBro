import { Injectable, NotFoundException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { PrismaService } from '@database/prisma.service';
import type { RegisterDeviceDto } from './dto/device.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async register(userId: string, input: RegisterDeviceDto): Promise<object> {
    const tokenDigest = createHmac(
      'sha256',
      process.env.PUSH_TOKEN_PEPPER ?? 'local-push-token-pepper',
    )
      .update(input.push_token)
      .digest('hex');
    const device = await this.prisma.deviceRegistration.upsert({
      where: { userId_deviceId: { userId, deviceId: input.device_id } },
      create: {
        userId,
        platform: input.platform,
        deviceId: input.device_id,
        pushToken: tokenDigest,
        appVersion: input.app_version,
        locale: input.locale,
        timezone: input.timezone,
      },
      update: {
        platform: input.platform,
        pushToken: tokenDigest,
        appVersion: input.app_version,
        locale: input.locale,
        timezone: input.timezone,
        lastSeenAt: new Date(),
        revokedAt: null,
        deletedAt: null,
      },
    });
    return this.project(device);
  }

  async revoke(userId: string, deviceId: string): Promise<object> {
    const updated = await this.prisma.deviceRegistration.updateMany({
      where: { userId, deviceId, revokedAt: null },
      data: { revokedAt: new Date(), pushToken: null },
    });
    if (updated.count === 0)
      throw new NotFoundException({ code: 'DEVICE_NOT_FOUND', message: 'Device not found' });
    return { device_id: deviceId, revoked: true };
  }

  async list(userId: string): Promise<object> {
    const rows = await this.prisma.deviceRegistration.findMany({
      where: { userId, deletedAt: null },
      orderBy: { lastSeenAt: 'desc' },
    });
    return { data: rows.map((device) => this.project(device)) };
  }

  async notifications(userId: string): Promise<object> {
    const rows = await this.prisma.notification.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return {
      data: rows.map((row) => ({
        id: row.id,
        category: row.category,
        title: row.title,
        body: row.body,
        resource:
          row.resourceType && row.resourceId
            ? { type: row.resourceType, id: row.resourceId }
            : null,
        read_at: row.readAt?.toISOString() ?? null,
        created_at: row.createdAt.toISOString(),
      })),
    };
  }

  async read(userId: string, id: string): Promise<object> {
    const updated = await this.prisma.notification.updateMany({
      where: { id, userId, deletedAt: null },
      data: { readAt: new Date() },
    });
    if (updated.count === 0)
      throw new NotFoundException({
        code: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification not found',
      });
    return { id, read: true };
  }

  bootstrapConfig(): object {
    return {
      schema_version: 1,
      minimum_version: { ios: '1.0.0', android: '1.0.0' },
      recommended_version: { ios: '1.0.0', android: '1.0.0' },
      maintenance: false,
      support_url: 'https://gymbro.example/support',
      legal_url: 'https://gymbro.example/legal',
      cache_seconds: 300,
    };
  }

  private project(device: {
    id: string;
    platform: string;
    deviceId: string;
    appVersion: string | null;
    locale: string | null;
    timezone: string | null;
    lastSeenAt: Date;
    revokedAt: Date | null;
  }): object {
    return {
      id: device.id,
      platform: device.platform.toLowerCase(),
      device_id: device.deviceId,
      app_version: device.appVersion,
      locale: device.locale,
      timezone: device.timezone,
      last_seen_at: device.lastSeenAt.toISOString(),
      revoked: Boolean(device.revokedAt),
    };
  }
}
