export type Trainer = {
  id: string;
  name: string;
  headline: string;
  rating: number;
  reviews: number;
  pricePaise: number;
  specializations: string[];
  languages: string[];
  available: string;
  accent: string;
};

export type ApiTrainer = {
  id: string;
  slug: string | null;
  name: string;
  headline: string | null;
  rating: number;
  rating_count: number;
  price_paise: number;
  specializations: string[];
  languages: string[];
};

export function trainerFromApi(value: ApiTrainer, index = 0): Trainer {
  return {
    id: value.slug ?? value.id,
    name: value.name,
    headline: value.headline ?? "Personal coaching built around your schedule",
    rating: value.rating,
    reviews: value.rating_count,
    pricePaise: value.price_paise,
    specializations: value.specializations,
    languages: value.languages,
    available: "View recurring times",
    accent: ["violet", "orange", "mint"][index % 3]!,
  };
}

export const trainers: Trainer[] = [
  {
    id: "aisha-khan",
    name: "Aisha Khan",
    headline: "Strength, mobility and sustainable habits",
    rating: 4.9,
    reviews: 128,
    pricePaise: 149900,
    specializations: ["Strength", "Mobility"],
    languages: ["English", "Hindi"],
    available: "Today, 6:30 PM",
    accent: "violet",
  },
  {
    id: "arjun-mehta",
    name: "Arjun Mehta",
    headline: "Bodyweight training for busy professionals",
    rating: 4.8,
    reviews: 94,
    pricePaise: 119900,
    specializations: ["Calisthenics", "Fat loss"],
    languages: ["English", "Gujarati"],
    available: "Tomorrow, 7:00 AM",
    accent: "orange",
  },
  {
    id: "meera-nair",
    name: "Meera Nair",
    headline: "Beginner-friendly conditioning and yoga",
    rating: 5,
    reviews: 76,
    pricePaise: 129900,
    specializations: ["Yoga", "Conditioning"],
    languages: ["English", "Malayalam"],
    available: "Tomorrow, 5:30 PM",
    accent: "mint",
  },
];

export function formatPaise(value: number): string {
  if (!Number.isInteger(value)) throw new Error("Money must be integer paise");
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value / 100);
}
