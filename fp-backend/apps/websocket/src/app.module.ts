import { Module } from '@nestjs/common';
import { CommonModule } from '@common/common.module';
import { CrossCuttingModule } from '@common/cross-cutting.module';
import { CommunicationCoreModule } from '@communication/communication-core.module';
import { TokenService } from '@identity/services/token.service';
import { ChatGateway } from './chat.gateway';

@Module({
  imports: [CommonModule, CrossCuttingModule, CommunicationCoreModule],
  providers: [TokenService, ChatGateway],
})
export class WebsocketAppModule {}
