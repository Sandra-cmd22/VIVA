import type { Event, ProfessionalProfile, User } from "@prisma/client";
import { isAdminEmail } from "./admin.js";
import { resolveStoredMediaUrl } from "./media-url.js";

const MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const WEEKDAYS = ["DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO"];

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function formatDayLabel(startsAt: Date) {
  const now = new Date();
  const today = startOfDay(now);
  const eventDay = startOfDay(startsAt);
  const diffDays = Math.round((eventDay.getTime() - today.getTime()) / 86400000);
  if (diffDays === 0) return "HOJE";
  if (diffDays === 1) return "AMANHÃ";
  if (diffDays >= 2 && diffDays <= 6) return WEEKDAYS[eventDay.getDay()];
  return WEEKDAYS[eventDay.getDay()];
}

function formatDayShort(startsAt: Date) {
  const d = startsAt;
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]}`;
}

function formatTime(startsAt: Date) {
  const h = String(startsAt.getHours()).padStart(2, "0");
  const m = String(startsAt.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

export type EventRow = Event;

function staticCoverUrl(imageFallback: number) {
  const index = Math.max(0, Math.min(10, imageFallback));
  return `/event-covers/cover-${String(index).padStart(2, "0")}.jpg`;
}

export function serializeEvent(event: EventRow) {
  const imageUrl = resolveStoredMediaUrl(event.imagePath, staticCoverUrl(event.imageFallback));
  return {
    id: event.id,
    creatorId: event.creatorId,
    title: event.title,
    category: event.category,
    date: formatDayLabel(event.startsAt),
    day: formatDayShort(event.startsAt),
    time: formatTime(event.startsAt),
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt?.toISOString() ?? null,
    place: event.place,
    address: event.address,
    latitude: event.latitude,
    longitude: event.longitude,
    price: event.priceLabel,
    organizer: event.organizerName,
    description: event.description,
    image: event.imageFallback,
    imageUrl,
    featured: event.featured,
    sponsored: event.sponsored,
    public: event.publicEvent,
    family: event.family,
    registration: event.registration,
    audience: event.audience ?? undefined,
    status: event.status,
    contact: event.contact,
    externalLink: event.externalLink ?? undefined,
    rejectionReason: event.rejectionReason ?? undefined,
  };
}

export function serializeCreatorListItem(
  user: User & { professionalProfile?: ProfessionalProfile | null },
) {
  const prefs = user.preferences;
  const establishment =
    prefs && typeof prefs === "object" && !Array.isArray(prefs) && "establishment" in prefs
      ? (prefs as { establishment?: Record<string, unknown> }).establishment
      : undefined;
  const displayName = user.professionalProfile?.businessName ?? user.name;
  return {
    id: user.id,
    displayName,
    name: user.name,
    category: user.professionalProfile?.category ?? "",
    city: user.city,
    address: typeof establishment?.endereco === "string" ? establishment.endereco : "",
  };
}

export function serializePublicCreator(
  user: User & { professionalProfile?: ProfessionalProfile | null },
  events: Event[],
) {
  const displayName = user.professionalProfile?.businessName ?? user.name;
  const subtitle = user.professionalProfile?.category ?? "Organizador de eventos";
  return {
    id: user.id,
    name: user.name,
    displayName,
    subtitle,
    city: user.city,
    role: user.role,
    verified: user.role === "professional",
    eventCount: events.length,
    events: events.map((e) => serializeEvent(e)),
  };
}

export function serializeUser(
  user: User & { professionalProfile?: ProfessionalProfile | null },
) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    city: user.city,
    avatarUrl: user.avatarPath
      ? resolveStoredMediaUrl(user.avatarPath, `/uploads/${user.avatarPath}`)
      : null,
    isAdmin: isAdminEmail(user.email),
    preferences: user.preferences,
    professionalProfile: user.professionalProfile
      ? {
          id: user.professionalProfile.id,
          businessName: user.professionalProfile.businessName,
          category: user.professionalProfile.category,
        }
      : null,
  };
}