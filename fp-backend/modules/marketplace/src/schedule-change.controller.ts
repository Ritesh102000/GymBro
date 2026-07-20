import { Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { CurrentPrincipal, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import { CreateScheduleChangeDto, RespondScheduleChangeDto } from './dto/marketplace.dto';
import { requiredIdempotencyKey } from './idempotency-header';
import { ScheduleChangeService } from './schedule-change.service';

@RequirePermissions('booking:self:read')
@Controller()
export class ScheduleChangeController {
  constructor(private readonly changes: ScheduleChangeService) {}

  @Get('bookings/:bookingId/schedule-changes')
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('bookingId') bookingId: string,
  ): Promise<object> {
    return this.changes.list(principal.userId, principal.roles, bookingId);
  }

  @RequirePermissions('booking:self:write')
  @Post('bookings/:bookingId/schedule-changes')
  propose(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('bookingId') bookingId: string,
    @Body() body: CreateScheduleChangeDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.changes.propose(
      principal.userId,
      principal.roles,
      bookingId,
      body,
      requiredIdempotencyKey(key),
    );
  }

  @RequirePermissions('booking:self:write')
  @Post('schedule-changes/:requestId/respond')
  respond(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('requestId') requestId: string,
    @Body() body: RespondScheduleChangeDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.changes.respond(
      principal.userId,
      principal.roles,
      requestId,
      body,
      requiredIdempotencyKey(key),
    );
  }
}
