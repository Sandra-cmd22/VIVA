type MapTarget = {
  latitude?: number | null;
  longitude?: number | null;
  address?: string;
  place: string;
};

export function buildMapsUrl(event: MapTarget) {
  if (typeof event.latitude === "number" && typeof event.longitude === "number") {
    return `https://www.google.com/maps/search/?api=1&query=${event.latitude},${event.longitude}`;
  }
  const parts = [event.place, event.address, "Limoeiro do Norte, CE"].filter(Boolean);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(", "))}`;
}