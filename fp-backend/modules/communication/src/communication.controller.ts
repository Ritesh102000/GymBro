import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CurrentPrincipal, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import { CommunicationService } from './communication.service';
import { CreateConversationDto, ReportMessageDto, SendMessageDto } from './dto/communication.dto';

@Controller('conversations')
export class CommunicationController {
  constructor(private readonly communication: CommunicationService) {}
  @RequirePermissions('chat:self:write')
  @Post()
  create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() input: CreateConversationDto,
  ): Promise<object> {
    return this.communication.create(principal.userId, principal.roles, input);
  }
  @RequirePermissions('chat:self:read')
  @Get()
  list(@CurrentPrincipal() principal: AuthPrincipal): Promise<object> {
    return this.communication.list(principal.userId);
  }
  @RequirePermissions('chat:self:read')
  @Get(':id/messages')
  messages(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Query('before') before?: string,
  ): Promise<object> {
    return this.communication.messages(principal.userId, id, before);
  }
  @RequirePermissions('chat:self:write')
  @Post(':id/messages')
  send(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() input: SendMessageDto,
  ): Promise<object> {
    return this.communication.send(principal.userId, id, input);
  }
  @RequirePermissions('chat:self:write')
  @Post(':id/read')
  read(@CurrentPrincipal() principal: AuthPrincipal, @Param('id') id: string): Promise<object> {
    return this.communication.acknowledge(principal.userId, id);
  }
  @RequirePermissions('chat:self:write')
  @Post('messages/:messageId/reports')
  report(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('messageId') messageId: string,
    @Body() input: ReportMessageDto,
  ): Promise<object> {
    return this.communication.report(principal.userId, messageId, input);
  }
}
