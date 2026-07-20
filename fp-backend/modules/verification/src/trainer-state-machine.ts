import { ConflictException } from '@nestjs/common';
import { TrainerVerificationStatus } from '@prisma/client';

const transitions: Readonly<
  Record<TrainerVerificationStatus, readonly TrainerVerificationStatus[]>
> = {
  DRAFT: [TrainerVerificationStatus.SUBMITTED, TrainerVerificationStatus.WITHDRAWN],
  SUBMITTED: [
    TrainerVerificationStatus.UNDER_REVIEW,
    TrainerVerificationStatus.APPROVED,
    TrainerVerificationStatus.REJECTED,
  ],
  UNDER_REVIEW: [TrainerVerificationStatus.APPROVED, TrainerVerificationStatus.REJECTED],
  APPROVED: [],
  REJECTED: [TrainerVerificationStatus.APPEALED],
  APPEALED: [TrainerVerificationStatus.UNDER_REVIEW],
  WITHDRAWN: [],
};

export function assertTrainerTransition(
  current: TrainerVerificationStatus,
  next: TrainerVerificationStatus,
): void {
  if (!transitions[current].includes(next)) {
    throw new ConflictException({
      code: 'INVALID_TRAINER_TRANSITION',
      message: `Trainer application cannot transition from ${current} to ${next}`,
    });
  }
}
