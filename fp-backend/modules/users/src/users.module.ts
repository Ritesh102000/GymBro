import { Module } from '@nestjs/common';
import { PrivacyController, UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController, PrivacyController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
