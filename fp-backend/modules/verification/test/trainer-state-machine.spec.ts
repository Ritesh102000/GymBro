import { ConflictException } from '@nestjs/common';
import { TrainerVerificationStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { assertTrainerTransition } from '../src/trainer-state-machine';

describe('trainer verification state machine', () => {
  it('accepts the foundation happy path', () => {
    expect(() =>
      assertTrainerTransition(TrainerVerificationStatus.DRAFT, TrainerVerificationStatus.SUBMITTED),
    ).not.toThrow();
    expect(() =>
      assertTrainerTransition(
        TrainerVerificationStatus.SUBMITTED,
        TrainerVerificationStatus.APPROVED,
      ),
    ).not.toThrow();
  });

  it('rejects terminal-state and contradictory decisions', () => {
    expect(() =>
      assertTrainerTransition(
        TrainerVerificationStatus.APPROVED,
        TrainerVerificationStatus.REJECTED,
      ),
    ).toThrow(ConflictException);
  });
});
