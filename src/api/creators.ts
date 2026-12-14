import type { CreatorProfile } from "../types/creator";
import type { EstablishmentListItem } from "../types/establishment";
import { apiRequest } from "./client";

export function fetchCreators(params?: { q?: string }) {
  const search = new URLSearchParams();
  if (params?.q?.trim()) search.set("q", params.q.trim());
  const qs = search.toString();
  return apiRequest<{ creators: EstablishmentListItem[] }>(
    `/creators${qs ? `?${qs}` : ""}`,
  );
}

export function fetchCreator(id: string) {
  return apiRequest<{ creator: CreatorProfile }>(`/creators/${id}`);
}