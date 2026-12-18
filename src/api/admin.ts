import type { EventItem } from "../types/event";
import { apiRequest } from "./client";

export function fetchModerationEvents(status: "pending_approval" | "published" | "rejected" = "pending_approval") {
  return apiRequest<{ events: EventItem[] }>(
    `/admin/events?status=${encodeURIComponent(status)}`,
    { auth: true, noStore: true },
  );
}

export function moderateEvent(eventId: string, action: "approve" | "reject", reason?: string) {
  return apiRequest<{ event: EventItem }>(`/admin/events/${eventId}/moderate`, {
    method: "PATCH",
    auth: true,
    body: JSON.stringify({ action, reason }),
  });
}