export type HomeBoostPackage = {
  days: number;
  priceLabel: string;
  priceCents: number;
};

import type { EventItem } from "./event";

export type HomeBannerBoost = {
  id: string;
  kind: "event" | "establishment";
  creatorId: string;
  eventId: string | null;
  days: number;
  priceLabel: string;
  bannerImageUrl: string;
  status: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  displayName: string;
  subtitle: string;
  city: string;
  event: EventItem | null;
};