import type { EventItem } from "../types/event";
import { apiRequest } from "./client";

export function fetchEvents(params?: { q?: string; category?: string }) {
  const search = new URLSearchParams();
  if (params?.q) search.set("q", params.q);
  if (params?.category) search.set("category", params.category);
  const qs = search.toString();
  return apiRequest<{ events: EventItem[] }>(`/events${qs ? `?${qs}` : ""}`);
}

export function fetchEvent(id: string) {
  return apiRequest<{ event: EventItem }>(`/events/${id}`);
}

export function fetchMyEvents() {
  return apiRequest<{ events: EventItem[] }>("/me/events", { auth: true });
}

export function shareEvent(id: string) {
  return apiRequest<{ shareUrl: string }>(`/events/${id}/share`, { method: "POST" });
}

export type PublishEventPayload = {
  title: string;
  category: string;
  description: string;
  date: string;
  start: string;
  end?: string;
  place: string;
  address?: string;
  free: boolean;
  price?: string;
  organizer: string;
  contact: string;
  link?: string;
  family?: boolean;
  registration?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  cover?: File | null;
};

export function createEvent(payload: PublishEventPayload) {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (key === "cover") return;
    if (value === undefined || value === null) return;
    if (key === "free" || key === "family" || key === "registration") {
      form.append(key, value ? "true" : "false");
    } else if (key === "latitude" || key === "longitude") {
      if (value !== null && value !== undefined && value !== "") {
        form.append(key, String(value));
      }
    } else form.append(key, String(value));
  });
  if (payload.cover) {
    form.append("cover", payload.cover, payload.cover.name || "cover.jpg");
  }
  return apiRequest<{ event: EventItem }>("/events", {
    method: "POST",
    auth: true,
    body: form,
  });
}