import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import type { CatalogQueryDto } from './dto/marketplace.dto';

type CatalogTrainer = Prisma.TrainerProfileGetPayload<{
  include: { user: { include: { profile: true } }; badges: true };
}>;

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CatalogQueryDto): Promise<object> {
    const rows = await this.prisma.trainerProfile.findMany({
      where: {
        status: 'APPROVED',
        isVisible: true,
        deletedAt: null,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
        ...(query.specialization ? { specializations: { has: query.specialization } } : {}),
        ...(query.language ? { languages: { has: query.language } } : {}),
        ...(query.q
          ? {
              OR: [
                { publicHeadline: { contains: query.q, mode: 'insensitive' } },
                { bio: { contains: query.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { user: { include: { profile: true } }, badges: true },
      orderBy: [{ ratingBasis: 'desc' }, { ratingCount: 'desc' }, { id: 'asc' }],
      take: query.limit + 1,
    });
    const hasMore = rows.length > query.limit;
    const page = rows.slice(0, query.limit);
    return {
      data: page.map((row) => this.project(row)),
      page: { next_cursor: hasMore ? page.at(-1)?.id : null, has_more: hasMore },
    };
  }

  async detail(idOrSlug: string): Promise<object> {
    const idLookup =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idOrSlug);
    const row = await this.prisma.trainerProfile.findFirst({
      where: {
        ...(idLookup ? { id: idOrSlug } : { slug: idOrSlug }),
        status: 'APPROVED',
        isVisible: true,
        deletedAt: null,
      },
      include: { user: { include: { profile: true } }, badges: true },
    });
    if (!row)
      throw new NotFoundException({ code: 'TRAINER_NOT_FOUND', message: 'Trainer not found' });
    return this.project(row);
  }

  private project(row: CatalogTrainer): object {
    return {
      id: row.id,
      slug: row.slug,
      name: row.user.profile?.displayName ?? 'GymBro Trainer',
      headline: row.publicHeadline ?? row.headline,
      bio: row.bio,
      specializations: row.specializations,
      languages: row.languages,
      years_experience: row.yearsExperience,
      price_paise: row.hourlyRatePaise,
      currency: 'INR',
      rating: row.ratingBasis / 100,
      rating_count: row.ratingCount,
      badges: row.badges.filter((badge) => !badge.revokedAt).map((badge) => badge.key),
    };
  }
}
