import { describe, expect, it } from 'vitest';
import { parseConfig } from './app-config';

const valid = {
  NODE_ENV: 'test',
  SERVICE_NAME: 'fp-test',
  DATABASE_URL: 'postgresql://fp:password@localhost:5432/fp_test',
  REDIS_URL: 'redis://:password@localhost:6379/1',
  IDENTITY_PROVIDER: 'fake',
  JWT_SECRET: 'a-secret-that-is-at-least-thirty-two-characters',
};

describe('parseConfig', () => {
  it('parses valid configuration and applies safe defaults', () => {
    const config = parseConfig(valid);
    expect(config.PORT).toBe(3000);
    expect(config.ACCESS_TOKEN_TTL_SECONDS).toBe(900);
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('reports invalid field names without reporting secret values', () => {
    const secret = 'short-secret-value';
    expect(() => parseConfig({ ...valid, JWT_SECRET: secret })).toThrowError(/JWT_SECRET/);
    expect(() => parseConfig({ ...valid, JWT_SECRET: secret })).not.toThrowError(secret);
  });

  it('forbids the fake provider and test OTP in production', () => {
    expect(() =>
      parseConfig({ ...valid, NODE_ENV: 'production', OTP_TEST_CODE: '123456' }),
    ).toThrowError(/IDENTITY_PROVIDER, OTP_TEST_CODE/);
  });
});
