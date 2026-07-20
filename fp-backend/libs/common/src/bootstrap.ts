import { type INestApplication, type Type, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { APP_CONFIG, type AppConfig } from './config/app-config';
import { SafeHttpExceptionFilter } from './errors/http-exception.filter';
import { createLogger } from './logger/logger';

export interface BootstrapOptions {
  module: Type<unknown>;
  globalPrefix?: string;
}

export async function bootstrap(options: BootstrapOptions): Promise<INestApplication> {
  const application = await NestFactory.create(options.module, { bufferLogs: true });
  const config = application.get<AppConfig>(APP_CONFIG);
  const logger = createLogger(config);
  application.useLogger({
    log: (message: unknown) => logger.info({ message }),
    error: (message: unknown, trace?: string) => logger.error({ message, trace }),
    warn: (message: unknown) => logger.warn({ message }),
    debug: (message: unknown) => logger.debug({ message }),
    verbose: (message: unknown) => logger.trace({ message }),
    fatal: (message: unknown) => logger.fatal({ message }),
  });
  application.use(helmet());
  application.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  application.useGlobalFilters(new SafeHttpExceptionFilter());
  application.enableShutdownHooks();
  if (options.globalPrefix) {
    application.setGlobalPrefix(options.globalPrefix, {
      exclude: ['healthz', 'readyz', 'metrics'],
    });
  }
  await application.listen(config.PORT, '0.0.0.0');
  logger.info({ port: config.PORT }, 'service started');
  return application;
}
