import { Module } from '@nestjs/common';
import { CommonModule } from '@common/common.module';
import { CrossCuttingModule } from '@common/cross-cutting.module';
import { StorageModule } from '@storage/storage.module';
import { MediaOutboxPublisher } from './media-outbox.publisher';

@Module({
  imports: [CommonModule, CrossCuttingModule, StorageModule],
  providers: [MediaOutboxPublisher],
})
export class WorkerAppModule {}
