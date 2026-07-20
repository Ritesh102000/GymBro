import { BadRequestException } from '@nestjs/common';

export function requiredIdempotencyKey(value?: string): string {
  if (!value?.trim())
    throw new BadRequestException({
      code: 'IDEMPOTENCY_KEY_REQUIRED',
      message: 'Idempotency-Key header is required',
    });
  return value;
}
