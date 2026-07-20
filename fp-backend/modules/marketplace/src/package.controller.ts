import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { CurrentPrincipal, Public, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import { RecurringPackageDto } from './dto/marketplace.dto';
import { requiredIdempotencyKey } from './idempotency-header';
import { PackageService } from './package.service';

@Controller()
export class PackageController {
  constructor(private readonly packages: PackageService) {}

  @Public()
  @Get('catalog/trainers/:trainerId/recurring-options')
  options(
    @Param('trainerId') trainerId: string,
    @Query('start_date') startDate?: string,
    @Query('week_start') legacyWeekStart?: string,
  ): Promise<object> {
    return this.packages.recurringOptions(trainerId, startDate ?? legacyWeekStart ?? '');
  }

  @Public()
  @Post('package-enrollments/quote')
  quote(@Body() body: RecurringPackageDto): Promise<object> {
    return this.packages.quote(body);
  }

  @RequirePermissions('booking:self:write')
  @Post('package-enrollments')
  create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: RecurringPackageDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.packages.create(principal.userId, body, requiredIdempotencyKey(key));
  }

  @RequirePermissions('booking:self:read')
  @Get('package-enrollments')
  list(@CurrentPrincipal() principal: AuthPrincipal): Promise<object> {
    return this.packages.list(principal.userId, principal.roles);
  }

  @RequirePermissions('booking:self:read')
  @Get('trainer/clients')
  clients(@CurrentPrincipal() principal: AuthPrincipal): Promise<object> {
    return this.packages.clients(principal.userId);
  }
}
