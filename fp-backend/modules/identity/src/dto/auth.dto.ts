import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegistrationDto {
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  display_name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(50)
  terms_version!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(50)
  privacy_version!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  timezone?: string;

  @IsOptional()
  @Matches(/^[a-z]{2}(-[A-Z]{2})?$/)
  locale?: string;
}

export class LoginDto {
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  device_name?: string;
}

export class RefreshDto {
  @IsString()
  @MinLength(32)
  @MaxLength(4096)
  refresh_token!: string;
}

export class LogoutDto {
  @IsOptional()
  @IsBoolean()
  all_sessions = false;
}

export class OtpStartDto {
  @Transform(normalizeEmail)
  @IsString()
  @MinLength(3)
  @MaxLength(320)
  identifier!: string;

  @IsIn(['sign_in', 'verify_identifier'])
  purpose!: 'sign_in' | 'verify_identifier';
}

export class RecoveryStartDto {
  @Transform(normalizeEmail)
  @IsString()
  @MinLength(3)
  @MaxLength(320)
  identifier!: string;
}

export class OtpVerifyDto {
  @IsUUID()
  challenge_id!: string;

  @Matches(/^[0-9]{6}$/)
  code!: string;
}

export class RecoveryResetDto {
  @IsString()
  @MinLength(32)
  reset_token!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  new_password!: string;
}
