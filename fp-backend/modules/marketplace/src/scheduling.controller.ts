import { Body, Controller, Get, Headers, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { CurrentPrincipal, Public, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import {
  AvailabilityTemplateDto,
  GenerateSlotsDto,
  HoldSlotDto,
  ReplaceWeeklyAvailabilityDto,
} from './dto/marketplace.dto';
import { SchedulingService } from './scheduling.service';
import { requiredIdempotencyKey } from './idempotency-header';

@Controller()
export class SchedulingController {
  constructor(private readonly scheduling: SchedulingService) {}

  @Public()
  @Get('catalog/trainers/:trainerId/slots')
  slots(
    @Param('trainerId') trainerId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<object> {
    return this.scheduling.publicSlots(trainerId, from, to);
  }

  @RequirePermissions('availability:self:write')
  @Get('availability/weekly')
  weekly(@CurrentPrincipal() principal: AuthPrincipal): Promise<object> {
    return this.scheduling.weekly(principal.userId);
  }

  @RequirePermissions('availability:self:write')
  @Put('availability/weekly')
  replaceWeekly(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: ReplaceWeeklyAvailabilityDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.scheduling.replaceWeekly(principal.userId, body, requiredIdempotencyKey(key));
  }

  @RequirePermissions('availability:self:write')
  @Post('availability/templates')
  createTemplate(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: AvailabilityTemplateDto,
  ): Promise<object> {
    return this.scheduling.createTemplate(principal.userId, body);
  }

  @RequirePermissions('availability:self:write')
  @Patch('availability/templates/:id')
  updateTemplate(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() body: AvailabilityTemplateDto,
  ): Promise<object> {
    return this.scheduling.updateTemplate(principal.userId, id, body);
  }

  @RequirePermissions('availability:self:write')
  @Post('availability/generate')
  generate(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: GenerateSlotsDto,
  ): Promise<object> {
    return this.scheduling.generate(principal.userId, body);
  }

  @RequirePermissions('booking:self:write')
  @Post('slot-holds')
  hold(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: HoldSlotDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.scheduling.hold(principal.userId, body, requiredIdempotencyKey(key));
  }
}
