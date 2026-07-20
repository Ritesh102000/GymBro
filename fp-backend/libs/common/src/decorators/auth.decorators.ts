import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest, AuthPrincipal } from '@identity/auth.types';

export const PUBLIC_ROUTE = 'fp:public';
export const REQUIRED_PERMISSIONS = 'fp:permissions';
export const MFA_MAX_AGE = 'fp:mfa-max-age';

export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(PUBLIC_ROUTE, true);
export const RequirePermissions = (...permissions: string[]): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRED_PERMISSIONS, permissions);
export const RequireRecentMfa = (maximumAgeSeconds = 900): MethodDecorator & ClassDecorator =>
  SetMetadata(MFA_MAX_AGE, maximumAgeSeconds);

export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthPrincipal =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().auth,
);
