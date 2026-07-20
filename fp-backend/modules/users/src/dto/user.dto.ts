import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class PreferencesDto {
  @IsBoolean()
  push_enabled!: boolean;

  @IsBoolean()
  email_enabled!: boolean;

  @IsIn(['metric', 'imperial'])
  measurement_system!: 'metric' | 'imperial';
}

export class UpdateCurrentUserDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  display_name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  timezone?: string;

  @IsOptional()
  @Matches(/^[a-z]{2}(-[A-Z]{2})?$/)
  locale?: string;

  @IsOptional()
  @IsIn(['beginner', 'intermediate', 'advanced', null])
  fitness_level?: 'beginner' | 'intermediate' | 'advanced' | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  goals?: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => PreferencesDto)
  preferences?: PreferencesDto;
}

export class CreateConsentDto {
  @IsIn([
    'terms_of_service',
    'privacy_policy',
    'health_data_processing',
    'ai_text_assistance',
    'ai_image_processing',
    'media_processing',
    'analytics',
  ])
  purpose!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(50)
  document_version!: string;

  @IsBoolean()
  granted!: boolean;
}

export class DataExportDto {
  @IsOptional()
  @IsIn(['json'])
  format = 'json' as const;
}

export class AccountDeletionDto {
  @IsIn([true])
  acknowledged!: true;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
