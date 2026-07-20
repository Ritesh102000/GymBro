import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request, { type Test as SuperTestRequest } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiAppModule } from '../../apps/api/src/app.module';
import { SafeHttpExceptionFilter } from '@common/errors/http-exception.filter';

interface SessionBody {
  access_token: string;
  refresh_token: string;
  user: { id: string; roles: string[] };
}

describe('Phase 1 foundation flow', () => {
  let application: INestApplication;
  const prisma = new PrismaClient();
  let clientSession: SessionBody;
  let rotatedSession: SessionBody;
  let trainerApplicationId: string;
  let adminSession: SessionBody;
  const clientEmail = `client-${randomUUID()}@example.invalid`;
  const adminEmail = `admin-${randomUUID()}@example.invalid`;
  const password = 'Foundation-password-123';

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE users, audit_records, idempotency_records, outbox_events, inbox_events RESTART IDENTITY CASCADE',
    );
    const module = await Test.createTestingModule({ imports: [ApiAppModule] }).compile();
    application = module.createNestApplication();
    application.setGlobalPrefix('api/v1', { exclude: ['healthz', 'readyz', 'metrics'] });
    application.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    application.useGlobalFilters(new SafeHttpExceptionFilter());
    await application.init();
  });

  afterAll(async () => {
    await application.close();
    await prisma.$disconnect();
  });

  it('reports liveness, readiness, and Prometheus metrics', async () => {
    await request(application.getHttpServer()).get('/healthz').expect(200, { status: 'ok' });
    const readiness = await request(application.getHttpServer()).get('/readyz').expect(200);
    expect(readiness.body.dependencies).toEqual({ postgres: 'up', redis: 'up' });
    const metrics = await request(application.getHttpServer()).get('/metrics').expect(200);
    expect(metrics.text).toContain('fp_process_cpu');
  });

  it('registers, logs in, and rotates a mobile session', async () => {
    const registration = await request(application.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', randomUUID())
      .send({
        email: clientEmail,
        password,
        display_name: 'Foundation Client',
        terms_version: '2026-01',
        privacy_version: '2026-01',
      })
      .expect(201);
    clientSession = registration.body as SessionBody;
    expect(clientSession.user.roles).toEqual(['client']);

    const login = await request(application.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: clientEmail, password, device_name: 'iPhone test client' })
      .expect(200);
    expect((login.body as SessionBody).user.id).toBe(clientSession.user.id);

    const refresh = await request(application.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Idempotency-Key', randomUUID())
      .send({ refresh_token: clientSession.refresh_token })
      .expect(200);
    rotatedSession = refresh.body as SessionBody;
    expect(rotatedSession.refresh_token).not.toBe(clientSession.refresh_token);
  });

  it('enforces ownership and updates only the current profile', async () => {
    await request(application.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${rotatedSession.access_token}`)
      .expect(200);
    const update = await request(application.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${rotatedSession.access_token}`)
      .set('Idempotency-Key', randomUUID())
      .send({
        display_name: 'Updated Mobile Client',
        goals: ['mobility'],
        preferences: { push_enabled: true, email_enabled: false, measurement_system: 'metric' },
      })
      .expect(200);
    expect(update.body.profile.display_name).toBe('Updated Mobile Client');
  });

  it('submits a trainer application and denies client access to admin review', async () => {
    const response = await request(application.getHttpServer())
      .post('/api/v1/trainers/applications')
      .set('Authorization', `Bearer ${rotatedSession.access_token}`)
      .set('Idempotency-Key', randomUUID())
      .send({
        bio: 'Certified strength coach focused on safe, sustainable mobile-first client programs.',
        years_experience: 5,
        specializations: ['strength'],
        languages: ['English', 'Hindi'],
        evidence: [{ kind: 'certification', reference_id: randomUUID() }],
      })
      .expect(201);
    trainerApplicationId = response.body.id as string;
    await request(application.getHttpServer())
      .get(`/api/v1/admin/trainer-applications/${trainerApplicationId}`)
      .set('Authorization', `Bearer ${rotatedSession.access_token}`)
      .expect(403);
  });

  it('requires an authorized recent-MFA administrator and grants trainer role atomically', async () => {
    const registration = await request(application.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', randomUUID())
      .send({
        email: adminEmail,
        password,
        display_name: 'Foundation Admin',
        terms_version: '2026-01',
        privacy_version: '2026-01',
      })
      .expect(201);
    const provisional = registration.body as SessionBody;
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { key: 'admin' } });
    await prisma.userRole.create({ data: { userId: provisional.user.id, roleId: adminRole.id } });

    const challenge = await request(application.getHttpServer())
      .post('/api/v1/auth/otp/start')
      .set('Idempotency-Key', randomUUID())
      .send({ identifier: adminEmail, purpose: 'sign_in' })
      .expect(202);
    const verified = await request(application.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .set('Idempotency-Key', randomUUID())
      .send({ challenge_id: challenge.body.challenge_id, code: '123456' })
      .expect(200);
    adminSession = verified.body as SessionBody;

    const decision = await request(application.getHttpServer())
      .post(`/api/v1/admin/trainer-applications/${trainerApplicationId}/decision`)
      .set('Authorization', `Bearer ${adminSession.access_token}`)
      .set('Idempotency-Key', randomUUID())
      .send({
        decision: 'approve',
        reason_code: 'credentials_verified',
        reason: 'Credentials verified by foundation test.',
      })
      .expect(201);
    expect(decision.body.status).toBe('approved');

    const trainerRole = await prisma.role.findUniqueOrThrow({ where: { key: 'trainer' } });
    await expect(
      prisma.userRole.count({
        where: { userId: clientSession.user.id, roleId: trainerRole.id, deletedAt: null },
      }),
    ).resolves.toBe(1);
    await expect(
      prisma.verificationDecision.count({ where: { trainerProfileId: trainerApplicationId } }),
    ).resolves.toBe(1);
  });

  it('detects refresh replay and revokes the token family', async () => {
    await request(application.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Idempotency-Key', randomUUID())
      .send({ refresh_token: clientSession.refresh_token })
      .expect(401);
    await request(application.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Idempotency-Key', randomUUID())
      .send({ refresh_token: rotatedSession.refresh_token })
      .expect(401);
  });

  it('allows only one winner during concurrent mobile refresh', async () => {
    const email = `concurrent-${randomUUID()}@example.invalid`;
    const registration = await request(application.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', randomUUID())
      .send({
        email,
        password,
        display_name: 'Concurrent Client',
        terms_version: '2026-01',
        privacy_version: '2026-01',
      })
      .expect(201);
    const session = registration.body as SessionBody;
    const refresh = (): SuperTestRequest =>
      request(application.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Idempotency-Key', randomUUID())
        .send({ refresh_token: session.refresh_token });
    const responses = await Promise.all([refresh(), refresh()]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 401]);
  });
});
