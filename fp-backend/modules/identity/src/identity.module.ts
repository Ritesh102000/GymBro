import { Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '@common/config/app-config';
import { CommonModule } from '@common/common.module';
import { AuthController } from './controllers/auth.controller';
import { CognitoIdentityProviderAdapter } from './providers/cognito-identity-provider.adapter';
import { FakeIdentityProviderAdapter } from './providers/fake-identity-provider.adapter';
import { IDENTITY_PROVIDER_ADAPTER } from './providers/identity-provider.adapter';
import type { IdentityProviderAdapter } from './providers/identity-provider.adapter';
import { IdentityRepository } from './repositories/identity.repository';
import { LoginService } from './services/login.service';
import { OtpService } from './services/otp.service';
import { RecoveryService } from './services/recovery.service';
import { RegistrationService } from './services/registration.service';
import { SessionService } from './services/session.service';
import { TokenService } from './services/token.service';

@Module({
  imports: [CommonModule],
  controllers: [AuthController],
  providers: [
    FakeIdentityProviderAdapter,
    CognitoIdentityProviderAdapter,
    {
      provide: IDENTITY_PROVIDER_ADAPTER,
      inject: [APP_CONFIG, FakeIdentityProviderAdapter, CognitoIdentityProviderAdapter],
      useFactory: (
        config: AppConfig,
        fake: FakeIdentityProviderAdapter,
        cognito: CognitoIdentityProviderAdapter,
      ): IdentityProviderAdapter => (config.IDENTITY_PROVIDER === 'cognito' ? cognito : fake),
    },
    TokenService,
    IdentityRepository,
    SessionService,
    RegistrationService,
    LoginService,
    OtpService,
    RecoveryService,
  ],
  exports: [TokenService, SessionService, IdentityRepository, IDENTITY_PROVIDER_ADAPTER],
})
export class IdentityModule {}
