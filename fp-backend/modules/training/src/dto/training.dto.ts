import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateGoalDto {
  @IsString() @MaxLength(140) title!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsObject() target?: Record<string, unknown>;
}

export class CreateWorkoutPlanDto {
  @IsString() @MaxLength(140) title!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsObject() content!: Record<string, unknown>;
}

export class CreatePlanVersionDto {
  @IsObject() content!: Record<string, unknown>;
}

export class AssignPlanDto {
  @IsUUID() client_id!: string;
  @IsDateString() starts_on!: string;
  @IsOptional() @IsDateString() ends_on?: string;
}

export class StartWorkoutDto {
  @IsUUID() assignment_id!: string;
  @IsDateString() scheduled_on!: string;
}

export class ExerciseSetDto {
  @IsUUID() exercise_id!: string;
  @Type(() => Number) @IsInt() @Min(0) set_index!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) reps?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) weight_grams?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) duration_seconds?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) distance_meters?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10) effort?: number;
}

export class CompleteWorkoutDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(10) effort!: number;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class ProgressMeasurementDto {
  @IsString() @MaxLength(64) kind!: string;
  @Type(() => Number) @IsInt() value_integer!: number;
  @IsString() @MaxLength(24) unit!: string;
  @IsDateString() measured_at!: string;
}

export class SessionNoteDto {
  @IsUUID() client_id!: string;
  @IsString() @MaxLength(4000) body!: string;
  @IsBoolean() client_visible = false;
}

export class ReviewDto {
  @IsUUID() booking_id!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(5) rating!: number;
  @IsOptional() @IsString() @MaxLength(2000) body?: string;
}
