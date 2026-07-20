import { Global, MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { APP_CONFIG, parseConfig } from './config/app-config';
import { HealthController } from './health/health.controller';
import { RedisService } from './health/redis.service';
import { CorrelationMiddleware } from './logger/correlation.middleware';
import { MetricsService } from './metrics/metrics.service';
import { PrismaModule } from '@database/prisma.module';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_CONFIG,
      useFactory: (): ReturnType<typeof parseConfig> => parseConfig(process.env),
    },
    RedisService,
    MetricsService,
  ],
  exports: [APP_CONFIG, RedisService, MetricsService, PrismaModule],
})
export class CommonModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationMiddleware).forRoutes('{*path}');
  }
}
