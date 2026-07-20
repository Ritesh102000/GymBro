import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AdminModule } from '@admin/admin.module';
import { AuthorizationService } from '@common/auth/authorization.service';
import { CommonModule } from '@common/common.module';
import { CrossCuttingModule } from '@common/cross-cutting.module';
import { AccessTokenGuard } from '@common/guards/access-token.guard';
import { AuthorizationGuard } from '@common/guards/authorization.guard';
import { IdentityModule } from '@identity/identity.module';
import { TrainersModule } from '@trainers/trainers.module';
import { UsersModule } from '@users/users.module';
import { MarketplaceModule } from '../../../modules/marketplace/src/marketplace.module';
import { CommunicationModule } from '@communication/communication.module';
import { TrainingModule } from '@training/training.module';
import { MediaModule } from '@media/media.module';
import { NotificationsModule } from '@notifications/notifications.module';

@Module({
  imports: [
    CommonModule,
    CrossCuttingModule,
    IdentityModule,
    UsersModule,
    TrainersModule,
    AdminModule,
    MarketplaceModule,
    CommunicationModule,
    TrainingModule,
    MediaModule,
    NotificationsModule,
  ],
  providers: [
    AuthorizationService,
    { provide: APP_GUARD, useClass: AccessTokenGuard },
    { provide: APP_GUARD, useClass: AuthorizationGuard },
  ],
})
export class ApiAppModule {}
