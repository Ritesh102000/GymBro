import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '@identity/auth.types';
import { MFA_MAX_AGE, PUBLIC_ROUTE, REQUIRED_PERMISSIONS } from '../decorators/auth.decorators';

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (
      this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true;
    }
    const required = this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      throw new ForbiddenException({ code: 'DEFAULT_DENY', message: 'Action is not authorized' });
    }
    const principal = context.switchToHttp().getRequest<AuthenticatedRequest>().auth;
    if (!required.every((permission) => principal.permissions.includes(permission))) {
      throw new ForbiddenException({
        code: 'PERMISSION_DENIED',
        message: 'Action is not authorized',
      });
    }
    const maximumAge = this.reflector.getAllAndOverride<number>(MFA_MAX_AGE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (maximumAge !== undefined) {
      const mfaTime = principal.mfaAt ? Date.parse(principal.mfaAt) : Number.NaN;
      if (!Number.isFinite(mfaTime) || Date.now() - mfaTime > maximumAge * 1000) {
        throw new ForbiddenException({
          code: 'RECENT_MFA_REQUIRED',
          message: 'Recent MFA is required',
        });
      }
    }
    return true;
  }
}
