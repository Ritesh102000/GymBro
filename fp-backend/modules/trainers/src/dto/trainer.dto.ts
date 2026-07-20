import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class TrainerEvidenceDto {
  @IsIn(['certification', 'identity', 'experience'])
  kind!: 'certification' | 'identity' | 'experience';

  @IsUUID()
  reference_id!: string;
}

export class TrainerApplicationDto {
  @IsString()
  @MinLength(50)
  @MaxLength(2000)
  bio!: string;

  @IsInt()
  @Min(0)
  @Max(80)
  years_experience!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  specializations!: string[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(2, { each: true })
  @MaxLength(35, { each: true })
  languages!: string[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => TrainerEvidenceDto)
  evidence!: TrainerEvidenceDto[];
}

export class TrainerUpdateDto {
  @IsOptional()
  @IsString()
  @MinLength(50)
  @MaxLength(2000)
  bio?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(80)
  years_experience?: number;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  specializations?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  languages?: string[];
}

export class TrainerDecisionDto {
  @IsIn(['approve', 'reject'])
  decision!: 'approve' | 'reject';

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  reason_code!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  reason!: string;
}
