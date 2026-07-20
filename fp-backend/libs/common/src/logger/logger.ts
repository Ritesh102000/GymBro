import pino, { type Logger } from 'pino';
import type { AppConfig } from '../config/app-config';

const REDACT_PATHS = [
  'password',
  'newPassword',
  'code',
  'otp',
  'accessToken',
  'refreshToken',
  'authorization',
  'req.headers.authorization',
  'req.headers.cookie',
  'req.body',
  'res.headers.set-cookie',
];

export function createLogger(config: Pick<AppConfig, 'LOG_LEVEL' | 'SERVICE_NAME'>): Logger {
  return pino({
    level: config.LOG_LEVEL,
    base: { service: config.SERVICE_NAME },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    serializers: {
      err: pino.stdSerializers.err,
      req(request: { id?: string; method?: string; url?: string }): object {
        return { id: request.id, method: request.method, url: request.url };
      },
    },
  });
}
