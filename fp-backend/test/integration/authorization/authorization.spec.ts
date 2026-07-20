import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { AuthorizationService } from '@common/auth/authorization.service';
import {
  MFA_MAX_AGE,
  PUBLIC_ROUTE,
  REQUIRED_PERMISSIONS,
} from '@common/decorators/auth.decorators';
import { AuthorizationGuard } from '@common/guards/authorization.guard';
import type { AuthPrincipal } from '@identity/auth.types';

function context(principal: AuthPrincipal): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => ({ auth: principal }) }),
  } as unknown as ExecutionContext;
}

function guard(metadata: Record<string, unknown>): AuthorizationGuard {
  const reflector = {
    getAllAndOverride: vi.fn((key: string) => metadata[key]),
  } as unknown as Reflector;
  return new AuthorizationGuard(reflector);
}

const client: AuthPrincipal = {
  userId: '88df203d-4f62-4707-8635-52ea1b96046d',
  sessionId: '1c43eb1e-8b45-4b8d-aef1-1848da33888d',
  roles: ['client'],
  permissions: ['profile:self:read'],
};

describe('authorization matrix', () => {
  it('allows explicit public routes', () => {
    expect(guard({ [PUBLIC_ROUTE]: true }).canActivate(context(client))).toBe(true);
  });

  it('defaults authenticated routes to deny', () => {
    expect(() => guard({}).canActivate(context(client))).toThrow(ForbiddenException);
  });

  it('allows every required permission and denies a wrong role/permission', () => {
    expect(
      guard({ [REQUIRED_PERMISSIONS]: ['profile:self:read'] }).canActivate(context(client)),
    ).toBe(true);
    expect(() =>
      guard({ [REQUIRED_PERMISSIONS]: ['trainer:review:decide'] }).canActivate(context(client)),
    ).toThrow(ForbiddenException);
  });

  it('requires recent MFA when the route declares it', () => {
    const metadata = { [REQUIRED_PERMISSIONS]: ['profile:self:read'], [MFA_MAX_AGE]: 900 };
    expect(() => guard(metadata).canActivate(context(client))).toThrow(ForbiddenException);
    expect(
      guard(metadata).canActivate(context({ ...client, mfaAt: new Date().toISOString() })),
    ).toBe(true);
  });

  it('enforces resource ownership independently of role', () => {
    const authorization = new AuthorizationService();
    expect(() => authorization.assertOwner(client, client.userId)).not.toThrow();
    expect(() => authorization.assertOwner(client, '7642273c-1027-44fc-aa6c-f97a9e05dd13')).toThrow(
      ForbiddenException,
    );
  });
});
