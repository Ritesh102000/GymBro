import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { CurrentPrincipal, Public, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import { RegisterDeviceDto } from './dto/device.dto';
import { NotificationsService } from './notifications.service';

@Controller()
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Public() @Get('mobile/bootstrap') bootstrap(): object {
    return this.notificationsService.bootstrapConfig();
  }
  @RequirePermissions('device:self:write') @Get('devices') devices(
    @CurrentPrincipal() p: AuthPrincipal,
  ): Promise<object> {
    return this.notificationsService.list(p.userId);
  }
  @RequirePermissions('device:self:write') @Post('devices') register(
    @CurrentPrincipal() p: AuthPrincipal,
    @Body() body: RegisterDeviceDto,
  ): Promise<object> {
    return this.notificationsService.register(p.userId, body);
  }
  @RequirePermissions('device:self:write') @Delete('devices/:deviceId') revoke(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('deviceId') id: string,
  ): Promise<object> {
    return this.notificationsService.revoke(p.userId, id);
  }
  @RequirePermissions('device:self:write') @Get('notifications') notifications(
    @CurrentPrincipal() p: AuthPrincipal,
  ): Promise<object> {
    return this.notificationsService.notifications(p.userId);
  }
  @RequirePermissions('device:self:write') @Post('notifications/:id/read') read(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id') id: string,
  ): Promise<object> {
    return this.notificationsService.read(p.userId, id);
  }
}
