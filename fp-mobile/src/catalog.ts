import { api } from './api';
import type { MobileTrainer } from './data';

export type CatalogTrainer = {
  id: string;
  slug: string;
  name: string;
  headline: string;
  specializations: string[];
  price_paise: number;
  rating: number;
};

export type CatalogPage = {
  data: CatalogTrainer[];
  page: { next_cursor: string | null; has_more: boolean };
};

const colors = ['#7257FF', '#FF7A3D', '#44C9A7', '#D65780'];

export function getCatalog(): Promise<CatalogPage> {
  return api<CatalogPage>('/catalog/trainers?limit=20');
}

export function getTrainer(idOrSlug: string): Promise<CatalogTrainer> {
  return api<CatalogTrainer>(`/catalog/trainers/${encodeURIComponent(idOrSlug)}`);
}

export function toMobileTrainer(trainer: CatalogTrainer, index = 0): MobileTrainer {
  const initials = trainer.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  return {
    id: trainer.slug,
    profileId: trainer.id,
    name: trainer.name,
    headline: trainer.headline,
    rating: trainer.rating,
    pricePaise: trainer.price_paise,
    tags: trainer.specializations.slice(0, 2),
    next: 'View live availability',
    color: colors[index % colors.length]!,
    initials,
  };
}
