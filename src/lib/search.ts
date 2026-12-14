import type { EstablishmentListItem } from "../types/establishment";
import type { EventItem } from "../types/event";

export function normalizeSearchText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export function eventMatchesQuery(event: EventItem, query: string) {
  const term = normalizeSearchText(query.trim());
  if (!term) return true;
  const haystack = normalizeSearchText(
    [
      event.title,
      event.category,
      event.place,
      event.address,
      event.organizer,
      event.description,
      event.price,
    ].join(" "),
  );
  return haystack.includes(term);
}

export function establishmentMatchesQuery(item: EstablishmentListItem, query: string) {
  const term = normalizeSearchText(query.trim());
  if (!term) return true;
  const haystack = normalizeSearchText(
    [item.displayName, item.name, item.category, item.city, item.address].join(" "),
  );
  return haystack.includes(term);
}