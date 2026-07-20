import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  CurrentPrincipal,
  RequirePermissions,
  RequireRecentMfa,
} from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import { TrainerDecisionDto } from '@trainers/dto/trainer.dto';
import { TrainerVerificationService } from './trainer-verification.service';

function key(value: string | undefined): string {
  if (!value || value.length > 128) {
    throw new BadRequestException({
      code: 'IDEMPOTENCY_KEY_REQUIRED',
      message: 'A valid Idempotency-Key is required',
    });
  }
  return value;
}

@Controller('admin/trainer-applications')
export class TrainerVerificationController {
  constructor(private readonly verification: TrainerVerificationService) {}

  @RequirePermissions('trainer:review:read')
  @RequireRecentMfa()
  @Get()
  list(@Query('status') status?: string): Promise<object> {
    return this.verification.list(status);
  }

  @RequirePermissions('trainer:review:read')
  @RequireRecentMfa()
  @Get(':application_id')
  get(@Param('application_id') applicationId: string): Promise<object> {
    return this.verification.get(applicationId);
  }

  @RequirePermissions('trainer:review:decide')
  @RequireRecentMfa()
  @Post(':application_id/decision')
  decide(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('application_id') applicationId: string,
    @Body() body: TrainerDecisionDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<object> {
    return this.verification.decide(principal.userId, applicationId, body, key(idempotencyKey));
  }
}
