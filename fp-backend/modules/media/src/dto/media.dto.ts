import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class RequestMediaUploadDto {
  @IsIn(['chat_attachment', 'progress_photo', 'profile_photo', 'verification_document'])
  purpose!: string;

  @IsIn(['image/jpeg', 'image/png', 'image/webp'])
  content_type!: string;

  @IsInt() @Min(1) @Max(10_485_760) size_bytes!: number;

  @Matches(/^[a-f0-9]{64}$/)
  checksum_sha256!: string;
}

export class CompleteMediaUploadDto {
  @IsUUID() media_id!: string;
}

export class MediaResultDto {
  @IsUUID() media_id!: string;
  @IsIn(['ready', 'rejected', 'quarantined']) status!: string;
  @IsOptional() @IsString() @Length(1, 512) safe_object_key?: string;
  @IsOptional() @IsString() @Length(1, 512) thumbnail_key?: string;
  @IsOptional() @IsString() @Length(1, 64) decision_code?: string;
}
