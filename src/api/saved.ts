import type { EventItem } from "../types/event";
import { apiRequest } from "./client";

export type SavedEventItem = {
  event: EventItem;
  reminderEnabled: boolean;
  remindAt: string | null;
};

export function fetchSavedEvents() {
  return apiRequest<{ items: SavedEventItem[] }>("/me/saved-events", { auth: true });
}

export function saveEvent(eventId: string, options?: { reminderEnabled?: boolean }) {
  return apiRequest<void>(`/me/saved-events/${eventId}`, {
    method: "PUT",
    auth: true,
    body: JSON.stringify(options ?? {}),
  });
}

export function updateSavedReminder(eventId: string, reminderEnabled: boolean) {
  return apiRequest<{ item: SavedEventItem }>(`/me/saved-events/${eventId}`, {
    method: "PATCH",
    auth: true,
    body: JSON.stringify({ reminderEnabled }),
  });
}

export function unsaveEvent(eventId: string) {
  return apiRequest<void>(`/me/saved-events/${eventId}`, {
    method: "DELETE",
    auth: true,
  });
}