import { GenericContainer, Wait } from 'testcontainers';
import { describe, expect, it } from 'vitest';

const enabled = process.env.RUN_TESTCONTAINERS === 'true';

describe.skipIf(!enabled)('Testcontainers runner proof', () => {
  it('starts a pinned PostgreSQL dependency and waits for readiness', async () => {
    const container = await new GenericContainer('postgres:16.10-alpine')
      .withEnvironment({
        POSTGRES_DB: 'fp',
        POSTGRES_USER: 'fp',
        POSTGRES_PASSWORD: 'test-only-password',
      })
      .withExposedPorts(5432)
      .withWaitStrategy(Wait.forLogMessage(/database system is ready to accept connections/))
      .start();
    try {
      expect(container.getMappedPort(5432)).toBeGreaterThan(0);
    } finally {
      await container.stop();
    }
  }, 120_000);
});
