import { BadRequestException, Body, Controller, Get, Headers, Patch, Post } from '@nestjs/common';
import { CurrentPrincipal, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import { TrainerApplicationDto, TrainerUpdateDto } from './dto/trainer.dto';
import { TrainersService } from './trainers.service';

function key(value: string | undefined): string {
  if (!value || value.length > 128) {
    throw new BadRequestException({
      code: 'IDEMPOTENCY_KEY_REQUIRED',
      message: 'A valid Idempotency-Key is required',
    });
  }
  return value;
}

@Controller('trainers')
export class TrainersController {
  constructor(private readonly trainers: TrainersService) {}

  @RequirePermissions('trainer:apply')
  @Post('applications')
  apply(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: TrainerApplicationDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<object> {
    return this.trainers.apply(principal.userId, body, key(idempotencyKey));
  }

  @RequirePermissions('trainer:profile:read')
  @Get('me')
  current(@CurrentPrincipal() principal: AuthPrincipal): Promise<object> {
    return this.trainers.current(principal.userId);
  }

  @RequirePermissions('trainer:profile:write')
  @Patch('me')
  update(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: TrainerUpdateDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<object> {
    return this.trainers.update(principal.userId, body, key(idempotencyKey));
  }
}
