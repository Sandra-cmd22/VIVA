import { apiRequest } from "./client";

export type EventGoingState = {
  count: number;
  going: boolean;
};

export function fetchEventGoing(eventId: string) {
  return apiRequest<EventGoingState>(`/events/${eventId}/going`, {
    auth: true,
    noStore: true,
  });
}

export function markEventGoing(eventId: string) {
  return apiRequest<EventGoingState>(`/events/${eventId}/going`, {
    method: "PUT",
    auth: true,
    noStore: true,
  });
}

export function unmarkEventGoing(eventId: string) {
  return apiRequest<EventGoingState>(`/events/${eventId}/going`, {
    method: "DELETE",
    auth: true,
    noStore: true,
  });
}

export function fetchMyGoingEventIds() {
  return apiRequest<{ eventIds: string[] }>("/me/going-events", { auth: true, noStore: true });
}