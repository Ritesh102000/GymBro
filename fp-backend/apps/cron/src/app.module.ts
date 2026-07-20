import { Module } from '@nestjs/common';
import { CommonModule } from '@common/common.module';
import { CrossCuttingModule } from '@common/cross-cutting.module';

@Module({ imports: [CommonModule, CrossCuttingModule] })
export class CronAppModule {}
