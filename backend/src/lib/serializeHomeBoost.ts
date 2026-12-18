import type { Event, HomeBannerBoost, ProfessionalProfile, User } from "@prisma/client";
import { resolveStoredMediaUrl } from "./media-url.js";
import { serializeEvent } from "./serializers.js";

type Row = HomeBannerBoost & {
  creator: User & { professionalProfile?: ProfessionalProfile | null };
  event?: Event | null;
};

export function serializeHomeBoost(row: Row) {
  if (row.event) {
    const event = serializeEvent(row.event);
    return {
      id: row.id,
      kind: "event" as const,
      creatorId: row.creatorId,
      eventId: row.event.id,
      days: row.days,
      priceLabel: row.priceLabel,
      bannerImageUrl: event.imageUrl,
      status: row.status,
      isActive: row.isActive,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      displayName: event.title,
      subtitle: event.category,
      city: event.place,
      event,
    };
  }

  const displayName = row.creator.professionalProfile?.businessName ?? row.creator.name;
  const subtitle = row.creator.professionalProfile?.category ?? "";
  const bannerImageUrl = resolveStoredMediaUrl(row.bannerPath, "/event-covers/cover-00.jpg");
  return {
    id: row.id,
    kind: "establishment" as const,
    creatorId: row.creatorId,
    eventId: null as string | null,
    days: row.days,
    priceLabel: row.priceLabel,
    bannerImageUrl,
    status: row.status,
    isActive: row.isActive,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    displayName,
    subtitle,
    city: row.creator.city,
    event: null as ReturnType<typeof serializeEvent> | null,
  };
}