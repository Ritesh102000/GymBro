import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentPrincipal, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal, UserProjection } from '@identity/auth.types';
import {
  AccountDeletionDto,
  CreateConsentDto,
  DataExportDto,
  UpdateCurrentUserDto,
} from './dto/user.dto';
import { UsersService } from './users.service';

function idempotencyKey(value: string | undefined): string {
  if (!value || value.length > 128) {
    throw new BadRequestException({
      code: 'IDEMPOTENCY_KEY_REQUIRED',
      message: 'A valid Idempotency-Key is required',
    });
  }
  return value;
}

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @RequirePermissions('profile:self:read')
  @Get('me')
  current(@CurrentPrincipal() principal: AuthPrincipal): Promise<UserProjection> {
    return this.users.current(principal.userId);
  }

  @RequirePermissions('profile:self:write')
  @Patch('me')
  update(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: UpdateCurrentUserDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<UserProjection> {
    return this.users.update(principal.userId, body, idempotencyKey(key));
  }

  @RequirePermissions('consent:self:write')
  @Post('me/consents')
  recordConsent(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateConsentDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<unknown> {
    return this.users.recordConsent(principal.userId, body, idempotencyKey(key));
  }
}

@Controller('users/me')
export class PrivacyController {
  constructor(private readonly users: UsersService) {}

  @RequirePermissions('privacy:self:write')
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('data-exports')
  requestExport(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: DataExportDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<unknown> {
    return this.users.requestExport(principal.userId, body, idempotencyKey(key));
  }

  @RequirePermissions('privacy:self:read')
  @Get('data-exports/:request_id')
  exportStatus(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('request_id') requestId: string,
  ): Promise<unknown> {
    return this.users.exportStatus(principal.userId, requestId);
  }

  @RequirePermissions('privacy:self:read')
  @Get('data-exports/:request_id/download')
  exportDownload(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('request_id') requestId: string,
  ): Promise<unknown> {
    return this.users.exportDownload(principal.userId, requestId);
  }

  @RequirePermissions('privacy:self:write')
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('account-deletion')
  requestDeletion(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: AccountDeletionDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<unknown> {
    return this.users.requestDeletion(principal.userId, body, idempotencyKey(key));
  }

  @RequirePermissions('privacy:self:read')
  @Get('account-deletion/:request_id')
  deletionStatus(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('request_id') requestId: string,
  ): Promise<unknown> {
    return this.users.deletionStatus(principal.userId, requestId);
  }

  @RequirePermissions('privacy:self:write')
  @Post('account-deletion/:request_id/cancel')
  cancelDeletion(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('request_id') requestId: string,
    @Headers('idempotency-key') key?: string,
  ): Promise<unknown> {
    return this.users.cancelDeletion(principal.userId, requestId, idempotencyKey(key));
  }
}
