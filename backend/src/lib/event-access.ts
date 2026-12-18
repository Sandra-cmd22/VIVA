import { EventStatus, type Event } from "@prisma/client";
import { isAdminEmail } from "./admin.js";

export function canViewNonPublicEvent(
  event: Event,
  viewer: { id: string; email: string } | null,
): boolean {
  if (event.status === EventStatus.published) return true;
  if (!viewer) return false;
  if (event.creatorId === viewer.id) return true;
  if (isAdminEmail(viewer.email)) return true;
  return false;
}