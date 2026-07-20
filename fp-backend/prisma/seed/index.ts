import { PrismaClient } from '@prisma/client';
import { randomUUID, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';

const prisma = new PrismaClient();
const scrypt = promisify(scryptCallback);

async function localPasswordHash(password: string): Promise<string> {
  const salt = randomUUID().replaceAll('-', '');
  const derived = (await scrypt(password, salt, 32)) as Buffer;
  return `v1:${salt}:${derived.toString('hex')}`;
}

const permissions = {
  'session:self': 'Manage the current user session',
  'profile:self:read': 'Read the current user profile',
  'profile:self:write': 'Update the current user profile',
  'consent:self:write': 'Record a current-user consent decision',
  'privacy:self:read': 'Read current-user privacy request state',
  'privacy:self:write': 'Create or cancel current-user privacy requests',
  'trainer:apply': 'Submit a trainer application',
  'trainer:profile:read': 'Read the current trainer profile',
  'trainer:profile:write': 'Update the current trainer profile',
  'trainer:review:read': 'Read trainer verification applications',
  'trainer:review:decide': 'Approve or reject trainer applications',
  'booking:self:read': 'Read authorized bookings and sessions',
  'booking:self:write': 'Create holds, bookings, cancellations, and reschedules',
  'availability:self:write': 'Manage current trainer availability',
  'payment:self:write': 'Create and manage own payment operations',
  'chat:self:read': 'Read authorized conversations',
  'chat:self:write': 'Send and acknowledge authorized messages',
  'training:self:read': 'Read authorized workouts and progress',
  'training:self:write': 'Log own workouts and progress',
  'training:trainer:write': 'Author and assign trainer workout plans',
  'media:self:write': 'Request and manage own media uploads',
  'device:self:write': 'Register and revoke own devices',
} as const;

const rolePermissions: Record<string, string[]> = {
  client: [
    'session:self',
    'profile:self:read',
    'profile:self:write',
    'consent:self:write',
    'privacy:self:read',
    'privacy:self:write',
    'trainer:apply',
    'booking:self:read',
    'booking:self:write',
    'payment:self:write',
    'chat:self:read',
    'chat:self:write',
    'training:self:read',
    'training:self:write',
    'media:self:write',
    'device:self:write',
  ],
  trainer: [
    'session:self',
    'profile:self:read',
    'profile:self:write',
    'consent:self:write',
    'privacy:self:read',
    'privacy:self:write',
    'trainer:profile:read',
    'trainer:profile:write',
    'booking:self:read',
    'booking:self:write',
    'availability:self:write',
    'chat:self:read',
    'chat:self:write',
    'training:self:read',
    'training:trainer:write',
    'media:self:write',
    'device:self:write',
  ],
  admin: [
    'session:self',
    'profile:self:read',
    'profile:self:write',
    'consent:self:write',
    'privacy:self:read',
    'privacy:self:write',
    'trainer:review:read',
    'trainer:review:decide',
    'booking:self:read',
    'chat:self:read',
    'training:self:read',
    'media:self:write',
    'device:self:write',
  ],
};

async function seed(): Promise<void> {
  const demoPasswordHash = await localPasswordHash(
    process.env.LOCAL_DEMO_PASSWORD ?? 'GymBroDemo#2026',
  );
  const permissionRows = new Map<string, string>();
  for (const [key, description] of Object.entries(permissions)) {
    const permission = await prisma.permission.upsert({
      where: { key },
      create: { key, description },
      update: { description, deletedAt: null },
    });
    permissionRows.set(key, permission.id);
  }

  for (const [key, assignedPermissions] of Object.entries(rolePermissions)) {
    const role = await prisma.role.upsert({
      where: { key },
      create: { key, description: `${key} platform role` },
      update: { description: `${key} platform role`, deletedAt: null },
    });
    for (const permissionKey of assignedPermissions) {
      const permissionId = permissionRows.get(permissionKey);
      if (!permissionId) throw new Error(`Missing permission ${permissionKey}`);
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        create: { roleId: role.id, permissionId },
        update: { deletedAt: null },
      });
    }
  }

  const trainerRole = await prisma.role.findUniqueOrThrow({ where: { key: 'trainer' } });
  const demoTrainers = [
    {
      userId: '11111111-1111-4111-8111-111111111111',
      email: 'aisha.trainer@example.invalid',
      name: 'Aisha Khan',
      slug: 'aisha-khan',
      headline: 'Strength, mobility and sustainable habits',
      bio: 'Practical strength coaching that adapts to real schedules and real recovery.',
      specializations: ['Strength', 'Mobility'],
      languages: ['English', 'Hindi'],
      pricePaise: 149900,
      ratingBasis: 490,
      ratingCount: 128,
    },
    {
      userId: '22222222-2222-4222-8222-222222222222',
      email: 'arjun.trainer@example.invalid',
      name: 'Arjun Mehta',
      slug: 'arjun-mehta',
      headline: 'Bodyweight training for busy professionals',
      bio: 'Portable training plans built for consistency at home, outdoors, or while traveling.',
      specializations: ['Calisthenics', 'Fat loss'],
      languages: ['English', 'Gujarati'],
      pricePaise: 119900,
      ratingBasis: 480,
      ratingCount: 94,
    },
    {
      userId: '33333333-3333-4333-8333-333333333333',
      email: 'meera.trainer@example.invalid',
      name: 'Meera Nair',
      slug: 'meera-nair',
      headline: 'Beginner-friendly conditioning and yoga',
      bio: 'Welcoming strength, mobility, and conditioning for people starting or restarting.',
      specializations: ['Yoga', 'Conditioning'],
      languages: ['English', 'Malayalam'],
      pricePaise: 129900,
      ratingBasis: 500,
      ratingCount: 76,
    },
  ];
  for (const [trainerIndex, demo] of demoTrainers.entries()) {
    const user = await prisma.user.upsert({
      where: { emailNormalized: demo.email },
      create: {
        id: demo.userId,
        emailNormalized: demo.email,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        profile: { create: { displayName: demo.name } },
        preference: { create: {} },
        identities: { create: { provider: 'FAKE', subject: `seed:${demo.slug}` } },
      },
      update: { status: 'ACTIVE', deletedAt: null },
    });
    await prisma.localIdentityCredential.upsert({
      where: { identifier: demo.email },
      create: {
        identifier: demo.email,
        subject: `seed:${demo.slug}`,
        passwordHash: demoPasswordHash,
      },
      update: { subject: `seed:${demo.slug}`, passwordHash: demoPasswordHash, deletedAt: null },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: trainerRole.id } },
      create: { userId: user.id, roleId: trainerRole.id },
      update: { deletedAt: null },
    });
    const trainer = await prisma.trainerProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        status: 'APPROVED',
        slug: demo.slug,
        headline: demo.headline,
        publicHeadline: demo.headline,
        bio: demo.bio,
        yearsExperience: 5,
        specializations: demo.specializations,
        languages: demo.languages,
        hourlyRatePaise: demo.pricePaise,
        ratingBasis: demo.ratingBasis,
        ratingCount: demo.ratingCount,
        isVisible: true,
        submittedAt: new Date(),
        verifiedAt: new Date(),
      },
      update: {
        status: 'APPROVED',
        slug: demo.slug,
        publicHeadline: demo.headline,
        bio: demo.bio,
        specializations: demo.specializations,
        languages: demo.languages,
        hourlyRatePaise: demo.pricePaise,
        ratingBasis: demo.ratingBasis,
        ratingCount: demo.ratingCount,
        isVisible: true,
        deletedAt: null,
      },
    });
    await prisma.trainerBadge.upsert({
      where: { trainerProfileId_key: { trainerProfileId: trainer.id, key: 'verified' } },
      create: { trainerProfileId: trainer.id, key: 'verified', grantedAt: new Date() },
      update: { revokedAt: null, deletedAt: null },
    });
    for (let weekday = 1; weekday <= 6; weekday += 1) {
      const availabilityId = `40000000-0000-4000-8${trainerIndex}00-00000000000${weekday}`;
      await prisma.availabilityTemplate.upsert({
        where: { id: availabilityId },
        create: {
          id: availabilityId,
          trainerProfileId: trainer.id,
          timezone: 'Asia/Kolkata',
          weekday,
          startMinute: 360,
          endMinute: 600,
          slotMinutes: 60,
          bufferMinutes: 0,
        },
        update: {
          trainerProfileId: trainer.id,
          timezone: 'Asia/Kolkata',
          weekday,
          startMinute: 360,
          endMinute: 600,
          slotMinutes: 60,
          bufferMinutes: 0,
          active: true,
          deletedAt: null,
        },
      });
    }
    for (let day = 1; day <= 56; day += 1) {
      const localDate = new Date();
      localDate.setUTCHours(0, 0, 0, 0);
      localDate.setUTCDate(localDate.getUTCDate() + day);
      const weekday = localDate.getUTCDay();
      if (weekday === 0) continue;
      for (let localHour = 6; localHour < 10; localHour += 1) {
        const startsAt = new Date(
          Date.UTC(
            localDate.getUTCFullYear(),
            localDate.getUTCMonth(),
            localDate.getUTCDate(),
            localHour,
          ) -
            330 * 60_000,
        );
        const endsAt = new Date(startsAt.getTime() + 60 * 60_000);
        await prisma.slot.upsert({
          where: {
            trainerProfileId_startsAt_endsAt: {
              trainerProfileId: trainer.id,
              startsAt,
              endsAt,
            },
          },
          create: { trainerProfileId: trainer.id, startsAt, endsAt },
          update: {},
        });
      }
    }
    for (let day = 1; day <= 10; day += 1) {
      const startsAt = new Date();
      startsAt.setUTCHours(13, 0, 0, 0);
      startsAt.setUTCDate(startsAt.getUTCDate() + day);
      const endsAt = new Date(startsAt.getTime() + 50 * 60_000);
      await prisma.slot.upsert({
        where: {
          trainerProfileId_startsAt_endsAt: {
            trainerProfileId: trainer.id,
            startsAt,
            endsAt,
          },
        },
        create: { trainerProfileId: trainer.id, startsAt, endsAt },
        update: {},
      });
    }
  }

  const clientRole = await prisma.role.findUniqueOrThrow({ where: { key: 'client' } });
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { key: 'admin' } });
  const demoAccounts = [
    {
      id: '55555555-5555-4555-8555-555555555555',
      email: 'demo.customer@example.invalid',
      name: 'Demo Customer',
      roleId: clientRole.id,
      subject: 'seed:demo-customer',
    },
    {
      id: '66666666-6666-4666-8666-666666666666',
      email: 'demo.admin@example.invalid',
      name: 'Demo Administrator',
      roleId: adminRole.id,
      subject: 'seed:demo-admin',
    },
  ];
  for (const account of demoAccounts) {
    const user = await prisma.user.upsert({
      where: { emailNormalized: account.email },
      create: {
        id: account.id,
        emailNormalized: account.email,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        profile: { create: { displayName: account.name } },
        preference: { create: {} },
        identities: { create: { provider: 'FAKE', subject: account.subject } },
      },
      update: { status: 'ACTIVE', deletedAt: null },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: account.roleId } },
      create: { userId: user.id, roleId: account.roleId },
      update: { deletedAt: null },
    });
    await prisma.localIdentityCredential.upsert({
      where: { identifier: account.email },
      create: {
        identifier: account.email,
        subject: account.subject,
        passwordHash: demoPasswordHash,
      },
      update: { subject: account.subject, passwordHash: demoPasswordHash, deletedAt: null },
    });
  }

  const exerciseSeed = [
    ['goblet-squat', 'Goblet squat', 'strength', ['dumbbell'], ['quads', 'glutes']],
    ['incline-push-up', 'Incline push-up', 'strength', ['bench'], ['chest', 'triceps']],
    ['romanian-deadlift', 'Romanian deadlift', 'strength', ['dumbbell'], ['hamstrings', 'glutes']],
    ['dead-bug', 'Dead bug', 'core', [], ['core']],
  ] as const;
  for (const [slug, name, category, equipment, muscleGroups] of exerciseSeed) {
    await prisma.exercise.upsert({
      where: { slug },
      create: {
        slug,
        name,
        category,
        equipment: [...equipment],
        muscleGroups: [...muscleGroups],
        instructions: ['Use a controlled range of motion.', 'Stop if pain occurs.'],
      },
      update: { name, active: true, deletedAt: null },
    });
  }
}

seed()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    process.stderr.write(
      `Seed failed: ${error instanceof Error ? error.message : 'unknown error'}\n`,
    );
    await prisma.$disconnect();
    process.exitCode = 1;
  });
