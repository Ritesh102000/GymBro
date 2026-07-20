import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { CurrentPrincipal, Public, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal, AuthSessionResponse } from '../auth.types';
import {
  LoginDto,
  LogoutDto,
  OtpStartDto,
  OtpVerifyDto,
  RecoveryResetDto,
  RecoveryStartDto,
  RefreshDto,
  RegistrationDto,
} from '../dto/auth.dto';
import { LoginService } from '../services/login.service';
import { OtpService, type ChallengeAccepted } from '../services/otp.service';
import { RecoveryService } from '../services/recovery.service';
import { RegistrationService } from '../services/registration.service';
import { SessionService } from '../services/session.service';

function requiredIdempotencyKey(value: string | undefined): string {
  if (!value || value.length > 128) {
    throw new BadRequestException({
      code: 'IDEMPOTENCY_KEY_REQUIRED',
      message: 'A valid Idempotency-Key is required',
    });
  }
  return value;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly registration: RegistrationService,
    private readonly loginService: LoginService,
    private readonly sessions: SessionService,
    private readonly otp: OtpService,
    private readonly recovery: RecoveryService,
  ) {}

  @Public()
  @Post('register')
  register(
    @Body() body: RegistrationDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<AuthSessionResponse> {
    return this.registration.register(body, requiredIdempotencyKey(key));
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() body: LoginDto): Promise<AuthSessionResponse> {
    return this.loginService.login(body);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  refresh(
    @Body() body: RefreshDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<AuthSessionResponse> {
    requiredIdempotencyKey(key);
    return this.sessions.refresh(body.refresh_token);
  }

  @RequirePermissions('session:self')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: LogoutDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<void> {
    requiredIdempotencyKey(key);
    await this.sessions.revoke(principal, body.all_sessions);
  }

  @Public()
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('otp/start')
  startOtp(
    @Body() body: OtpStartDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<ChallengeAccepted> {
    requiredIdempotencyKey(key);
    return this.otp.start(body);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('otp/verify')
  verifyOtp(
    @Body() body: OtpVerifyDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<AuthSessionResponse> {
    requiredIdempotencyKey(key);
    return this.otp.verify(body);
  }

  @Public()
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('recovery/start')
  startRecovery(
    @Body() body: RecoveryStartDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<ChallengeAccepted> {
    requiredIdempotencyKey(key);
    return this.recovery.start(body);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('recovery/verify')
  verifyRecovery(
    @Body() body: OtpVerifyDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<{ reset_token: string; expires_in: 600 }> {
    requiredIdempotencyKey(key);
    return this.recovery.verify(body);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('recovery/reset')
  resetRecovery(
    @Body() body: RecoveryResetDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<AuthSessionResponse> {
    requiredIdempotencyKey(key);
    return this.recovery.reset(body.reset_token, body.new_password);
  }
}
