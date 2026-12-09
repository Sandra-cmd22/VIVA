import type { CreatorProfile } from "../types/creator";
import { apiRequest } from "./client";

export function fetchCreator(id: string) {
  return apiRequest<{ creator: CreatorProfile }>(`/creators/${id}`);
}