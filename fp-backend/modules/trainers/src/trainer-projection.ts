import type { Prisma, TrainerVerificationStatus } from '@prisma/client';

export const trainerProjectionInclude = {
  badges: { where: { deletedAt: null, revokedAt: null } },
  evidence: { where: { deletedAt: null } },
} satisfies Prisma.TrainerProfileInclude;

export type TrainerWithDetails = Prisma.TrainerProfileGetPayload<{
  include: typeof trainerProjectionInclude;
}>;

const statusMap: Record<TrainerVerificationStatus, string> = {
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  UNDER_REVIEW: 'under_review',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  APPEALED: 'appeal_pending',
  WITHDRAWN: 'suspended',
};

export function projectTrainer(record: TrainerWithDetails): object {
  return {
    id: record.id,
    user_id: record.userId,
    status: statusMap[record.status],
    bio: record.bio ?? '',
    years_experience: record.yearsExperience ?? 0,
    specializations: record.specializations,
    languages: record.languages,
    badges: record.badges.map((badge) => badge.key),
    created_at: record.createdAt.toISOString(),
    updated_at: record.updatedAt.toISOString(),
    deleted_at: record.deletedAt?.toISOString() ?? null,
  };
}
