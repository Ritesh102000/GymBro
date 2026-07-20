import { Type } from 'class-transformer';
import {
  IsArray,
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CatalogQueryDto {
  @IsOptional() @IsString() @MaxLength(80) q?: string;
  @IsOptional() @IsString() @MaxLength(64) specialization?: string;
  @IsOptional() @IsString() @MaxLength(32) language?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit = 20;
  @IsOptional() @IsUUID() cursor?: string;
}

export class AvailabilityTemplateDto {
  @IsString() @MaxLength(64) timezone!: string;
  @IsInt() @Min(1) @Max(6) weekday!: number;
  @IsInt() @Min(0) @Max(1439) start_minute!: number;
  @IsInt() @Min(1) @Max(1440) end_minute!: number;
  @IsInt() @Min(15) @Max(180) slot_minutes = 50;
  @IsInt() @Min(0) @Max(120) buffer_minutes = 10;
  @IsOptional() @IsInt() @Min(1) version?: number;
}

export class WeeklyAvailabilityRangeDto {
  @IsInt() @Min(1) @Max(6) weekday!: number;
  @IsInt() @Min(0) @Max(1439) start_minute!: number;
  @IsInt() @Min(1) @Max(1440) end_minute!: number;
}

export class ReplaceWeeklyAvailabilityDto {
  @IsString() @MaxLength(64) timezone!: string;
  @IsInt() @Min(0) @Max(120) buffer_minutes = 0;
  @IsArray()
  @ArrayMaxSize(42)
  @ValidateNested({ each: true })
  @Type(() => WeeklyAvailabilityRangeDto)
  ranges!: WeeklyAvailabilityRangeDto[];
  @IsOptional() @IsInt() @Min(1) version?: number;
}

export class GenerateSlotsDto {
  @IsDateString() window_start!: string;
  @IsDateString() window_end!: string;
}

export class HoldSlotDto {
  @IsUUID() slot_id!: string;
}

export class CreateBookingDto {
  @IsUUID() hold_id!: string;
}

export class CancelBookingDto {
  @IsString() @Length(2, 64) reason_code!: string;
}

export class CreatePaymentOrderDto {
  @IsOptional() @IsUUID() booking_id?: string;
  @IsOptional() @IsUUID() enrollment_id?: string;
}

export class RecurringSelectionDto {
  @IsInt() @Min(1) @Max(6) weekday!: number;
  @IsInt() @Min(0) @Max(1439) start_minute!: number;
}

export class RecurringPackageDto {
  @IsString() @MaxLength(120) trainer_id!: string;
  @IsOptional() @IsDateString() start_date?: string;
  @IsOptional() @IsDateString() week_start?: string;
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => RecurringSelectionDto)
  selections!: RecurringSelectionDto[];
}

export class CreateScheduleChangeDto {
  @IsUUID() proposed_slot_id!: string;
  @IsOptional() @IsString() @MaxLength(500) message?: string;
}

export class RespondScheduleChangeDto {
  @IsBoolean() accept!: boolean;
}

export class SandboxWebhookDto {
  @IsUUID() event_id!: string;
  @IsIn(['payment.captured', 'payment.failed', 'refund.completed']) event_type!: string;
  @IsString() @MaxLength(128) provider_order_id!: string;
  @IsOptional() @IsString() @MaxLength(128) provider_payment_id?: string;
}

export class SessionEvidenceDto {
  @IsOptional() @IsArray() evidence?: Array<Record<string, unknown>>;
}
