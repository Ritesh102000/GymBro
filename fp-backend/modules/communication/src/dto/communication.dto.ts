import { IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateConversationDto {
  @IsUUID() booking_id!: string;
}

export class SendMessageDto {
  @IsUUID() client_message_id!: string;
  @IsString() @MaxLength(4000) body!: string;
  @IsOptional() @IsUUID() reply_to_id?: string;
  @IsOptional() @IsArray() @IsUUID('4', { each: true }) attachment_media_ids?: string[];
}

export class ReportMessageDto {
  @IsString() @MaxLength(64) reason_code!: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}
