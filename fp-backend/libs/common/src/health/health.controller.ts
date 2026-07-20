import { Controller, Get, Header, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '@database/prisma.service';
import { MetricsService } from '../metrics/metrics.service';
import { RedisService } from './redis.service';
import { Public } from '../decorators/auth.decorators';

@Public()
@Controller()
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly metrics: MetricsService,
  ) {}

  @Get('healthz')
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('readyz')
  async readiness(): Promise<{ status: 'ready'; dependencies: Record<string, 'up'> }> {
    const dependencies: Record<string, 'up' | 'down'> = { postgres: 'down', redis: 'down' };
    await Promise.allSettled([
      this.prisma.ping().then(() => (dependencies.postgres = 'up')),
      this.redis.ping().then(() => (dependencies.redis = 'up')),
    ]);
    if (Object.values(dependencies).some((status) => status === 'down')) {
      throw new ServiceUnavailableException({
        code: 'DEPENDENCY_UNAVAILABLE',
        message: 'One or more required dependencies are unavailable',
        dependencies,
      });
    }
    return { status: 'ready', dependencies: dependencies as Record<string, 'up'> };
  }

  @Get('metrics')
  @Header('content-type', 'text/plain; version=0.0.4; charset=utf-8')
  metricsEndpoint(): Promise<string> {
    return this.metrics.render();
  }
}
