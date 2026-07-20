import type { Prisma } from '@prisma/client';
import type { UserProjection } from './auth.types';

export const userProjectionInclude = {
  profile: true,
  preference: true,
  roles: { where: { deletedAt: null }, include: { role: true } },
} satisfies Prisma.UserInclude;

type ProjectableUser = Prisma.UserGetPayload<{ include: typeof userProjectionInclude }>;

const statusMap: Record<string, string> = {
  PENDING: 'pending_verification',
  ACTIVE: 'active',
  DISABLED: 'disabled',
  DELETION_PENDING: 'deletion_pending',
  DELETED: 'deleted',
};

export function projectUser(user: ProjectableUser): UserProjection {
  if (!user.profile || !user.preference) throw new Error('User projection is incomplete');
  return {
    id: user.id,
    roles: user.roles.map((membership) => membership.role.key),
    status: statusMap[user.status] ?? 'disabled',
    profile: {
      display_name: user.profile.displayName,
      timezone: user.profile.timezone,
      locale: user.profile.locale,
      fitness_level: user.profile.fitnessLevel,
      goals: user.profile.goals,
    },
    preferences: {
      push_enabled: user.preference.pushNotifications,
      email_enabled: user.preference.emailNotifications,
      measurement_system: user.preference.units.toLowerCase(),
    },
    created_at: user.createdAt.toISOString(),
    updated_at: user.updatedAt.toISOString(),
    deleted_at: user.deletedAt?.toISOString() ?? null,
  };
}
