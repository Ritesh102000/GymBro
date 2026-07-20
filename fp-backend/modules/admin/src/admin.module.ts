import { Module } from '@nestjs/common';
import { TrainerVerificationController } from './trainer-verification/trainer-verification.controller';
import { TrainerVerificationService } from './trainer-verification/trainer-verification.service';

@Module({
  controllers: [TrainerVerificationController],
  providers: [TrainerVerificationService],
})
export class AdminModule {}
