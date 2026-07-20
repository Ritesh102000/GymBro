import { Module } from '@nestjs/common';
import { CommunicationController } from './communication.controller';
import { CommunicationCoreModule } from './communication-core.module';

@Module({ imports: [CommunicationCoreModule], controllers: [CommunicationController] })
export class CommunicationModule {}
