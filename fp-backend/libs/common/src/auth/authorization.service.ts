import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthPrincipal } from '@identity/auth.types';

@Injectable()
export class AuthorizationService {
  assertOwner(principal: AuthPrincipal, ownerId: string): void {
    if (principal.userId !== ownerId) {
      throw new ForbiddenException({
        code: 'RESOURCE_FORBIDDEN',
        message: 'Action is not authorized',
      });
    }
  }
}
