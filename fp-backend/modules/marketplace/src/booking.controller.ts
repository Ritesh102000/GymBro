import { Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { CurrentPrincipal, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import { BookingService } from './booking.service';
import { CancelBookingDto, CreateBookingDto } from './dto/marketplace.dto';
import { requiredIdempotencyKey } from './idempotency-header';

@RequirePermissions('booking:self:read')
@Controller('bookings')
export class BookingController {
  constructor(private readonly bookings: BookingService) {}
  @RequirePermissions('booking:self:write')
  @Post()
  create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateBookingDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.bookings.create(principal.userId, body, requiredIdempotencyKey(key));
  }
  @Get() list(@CurrentPrincipal() principal: AuthPrincipal): Promise<object> {
    return this.bookings.list(principal.userId, principal.roles);
  }
  @Get(':id') detail(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
  ): Promise<object> {
    return this.bookings.detail(principal.userId, principal.roles, id);
  }
  @RequirePermissions('booking:self:write')
  @Post(':id/cancel')
  cancel(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() body: CancelBookingDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.bookings.cancel(principal.userId, id, body, requiredIdempotencyKey(key));
  }
}
