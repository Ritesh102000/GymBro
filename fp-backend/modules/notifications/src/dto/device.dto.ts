import { DevicePlatform } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class RegisterDeviceDto {
  @IsEnum(DevicePlatform) platform!: DevicePlatform;
  @IsString() @Length(8, 255) device_id!: string;
  @IsString() @Length(8, 512) push_token!: string;
  @IsOptional() @IsString() @MaxLength(32) app_version?: string;
  @IsOptional() @IsString() @MaxLength(16) locale?: string;
  @IsOptional() @IsString() @MaxLength(64) timezone?: string;
}
