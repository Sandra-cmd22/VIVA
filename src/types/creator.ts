import type { EventItem } from "./event";

export type CreatorProfile = {
  id: string;
  name: string;
  displayName: string;
  subtitle: string;
  city: string;
  role: "user" | "professional";
  verified: boolean;
  eventCount: number;
  events: EventItem[];
};