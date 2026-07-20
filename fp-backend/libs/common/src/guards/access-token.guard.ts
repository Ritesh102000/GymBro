import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountStatus } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import { TokenService } from '@identity/services/token.service';
import type { AuthenticatedRequest } from '@identity/auth.types';
import { PUBLIC_ROUTE } from '../decorators/auth.decorators';

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.header('authorization');
    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Authentication required',
      });
    }
    const principal = await this.tokens.verifyAccess(authorization.slice(7));
    const session = await this.prisma.session.findUnique({
      where: { id: principal.sessionId },
      include: { user: true },
    });
    if (
      !session ||
      session.userId !== principal.userId ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      session.deletedAt ||
      session.user.deletedAt ||
      session.user.status !== AccountStatus.ACTIVE
    ) {
      throw new UnauthorizedException({
        code: 'SESSION_REVOKED',
        message: 'Session is unavailable',
      });
    }
    request.auth = principal;
    return true;
  }
}
