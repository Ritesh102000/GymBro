import { z } from 'zod';

const optionalNonEmpty = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).optional(),
);

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    SERVICE_NAME: z
      .string()
      .regex(/^fp-[a-z0-9-]+$/)
      .default('fp-api'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    DATABASE_URL: z.string().url().startsWith('postgresql://'),
    REDIS_URL: z.string().url().startsWith('redis://'),
    IDENTITY_PROVIDER: z.enum(['fake', 'cognito']).default('fake'),
    JWT_ISSUER: z.string().min(1).default('fp-local'),
    JWT_AUDIENCE: z.string().min(1).default('fp-mobile'),
    JWT_SECRET: z.string().min(32),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_TOKEN_TTL_SECONDS: z.coerce.number().int().min(3600).max(31_536_000).default(2_592_000),
    OTP_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),
    OTP_TEST_CODE: optionalNonEmpty,
    COGNITO_REGION: z.string().min(1).default('ap-south-1'),
    COGNITO_USER_POOL_ID: optionalNonEmpty,
    COGNITO_CLIENT_ID: optionalNonEmpty,
    COGNITO_CLIENT_SECRET: optionalNonEmpty,
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30_000).default(10_000),
  })
  .superRefine((environment, context) => {
    if (environment.NODE_ENV === 'production' && environment.IDENTITY_PROVIDER === 'fake') {
      context.addIssue({
        code: 'custom',
        path: ['IDENTITY_PROVIDER'],
        message: 'fake is forbidden in production',
      });
    }
    if (environment.NODE_ENV === 'production' && environment.OTP_TEST_CODE) {
      context.addIssue({
        code: 'custom',
        path: ['OTP_TEST_CODE'],
        message: 'test code is forbidden in production',
      });
    }
    if (environment.IDENTITY_PROVIDER === 'cognito') {
      for (const key of ['COGNITO_USER_POOL_ID', 'COGNITO_CLIENT_ID'] as const) {
        if (!environment[key]) {
          context.addIssue({ code: 'custom', path: [key], message: 'required for cognito' });
        }
      }
    }
  });

export type AppConfig = Readonly<z.infer<typeof environmentSchema>>;

export const APP_CONFIG = Symbol('APP_CONFIG');

export function parseConfig(environment: NodeJS.ProcessEnv): AppConfig {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid application configuration in field(s): ${fields}`);
  }
  return Object.freeze(result.data);
}
