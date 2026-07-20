import { BadRequestException, Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { CurrentPrincipal, Public, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import { CompleteMediaUploadDto, MediaResultDto, RequestMediaUploadDto } from './dto/media.dto';
import { MediaService } from './media.service';

function requiredKey(value?: string): string {
  if (!value?.trim())
    throw new BadRequestException({
      code: 'IDEMPOTENCY_KEY_REQUIRED',
      message: 'Idempotency-Key header is required',
    });
  return value;
}

@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @RequirePermissions('media:self:write')
  @Post('uploads')
  request(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: RequestMediaUploadDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.media.requestUpload(principal.userId, body, requiredKey(key));
  }

  @RequirePermissions('media:self:write')
  @Post('uploads/:id/complete')
  complete(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() body: CompleteMediaUploadDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    if (body.media_id !== id)
      throw new BadRequestException({ code: 'MEDIA_ID_MISMATCH', message: 'Media ID mismatch' });
    return this.media.complete(principal.userId, id, requiredKey(key));
  }

  @RequirePermissions('media:self:write')
  @Get(':id')
  status(@CurrentPrincipal() principal: AuthPrincipal, @Param('id') id: string): Promise<object> {
    return this.media.status(principal.userId, id);
  }

  @RequirePermissions('media:self:write')
  @Post(':id/delivery')
  delivery(@CurrentPrincipal() principal: AuthPrincipal, @Param('id') id: string): Promise<object> {
    return this.media.delivery(principal.userId, id);
  }

  @Public()
  @Post('internal/results')
  result(
    @Body() body: MediaResultDto,
    @Headers('x-media-worker-secret') secret?: string,
  ): Promise<object> {
    return this.media.acceptResult(body, secret);
  }
}
