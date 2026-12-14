import type { EventItem } from "../types/event";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function dateInputFromIso(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function timeInputFromIso(iso: string) {
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export type PublishFormState = {
  title: string;
  category: string;
  description: string;
  date: string;
  start: string;
  end: string;
  place: string;
  address: string;
  free: boolean;
  price: string;
  organizer: string;
  contact: string;
  link: string;
  family: boolean;
  registration: boolean;
  mapEnabled: boolean;
  mapConfirmed: boolean;
  latitude: number | null;
  longitude: number | null;
};

export const EMPTY_PUBLISH_FORM: PublishFormState = {
  title: "",
  category: "",
  description: "",
  date: "",
  start: "",
  end: "",
  place: "",
  address: "",
  free: true,
  price: "",
  organizer: "",
  contact: "",
  link: "",
  family: true,
  registration: false,
  mapEnabled: false,
  mapConfirmed: false,
  latitude: null,
  longitude: null,
};

export function publishFormFromEvent(event: EventItem): PublishFormState {
  const starts = event.startsAt ? new Date(event.startsAt) : null;
  const hasMap =
    event.latitude != null &&
    event.longitude != null &&
    Number.isFinite(event.latitude) &&
    Number.isFinite(event.longitude);
  const isFree = event.price === "Gratuito" || event.price.toLowerCase().includes("gratuito");

  return {
    title: event.title,
    category: event.category,
    description: event.description,
    date: starts ? dateInputFromIso(event.startsAt!) : "",
    start: starts ? timeInputFromIso(event.startsAt!) : "",
    end: event.endsAt ? timeInputFromIso(event.endsAt) : "",
    place: event.place,
    address: event.address ?? "",
    free: isFree,
    price: isFree ? "" : event.price,
    organizer: event.organizer,
    contact: event.contact ?? "",
    link: event.externalLink ?? "",
    family: event.family ?? true,
    registration: event.registration ?? false,
    mapEnabled: hasMap,
    mapConfirmed: hasMap,
    latitude: hasMap ? event.latitude! : null,
    longitude: hasMap ? event.longitude! : null,
  };
}