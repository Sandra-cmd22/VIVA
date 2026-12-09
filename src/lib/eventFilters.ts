import type { EventItem } from "../types/event";

export function isWithinNextDays(startsAtIso: string | undefined, days: number) {
  if (!startsAtIso) return false;
  const start = new Date(startsAtIso);
  if (Number.isNaN(start.getTime())) return false;
  const now = new Date();
  const end = new Date(now);
  end.setDate(end.getDate() + days);
  end.setHours(23, 59, 59, 999);
  return start.getTime() >= now.getTime() - 60_000 && start.getTime() <= end.getTime();
}

export function matchesQuickFilter(event: EventItem, quick: string) {
  switch (quick) {
    case "Hoje":
      return event.date === "HOJE";
    case "Amanhã":
      return event.date === "AMANHÃ";
    case "Esta semana":
      return isWithinNextDays(event.startsAt, 7);
    case "Fim de semana":
      return ["SÁBADO", "DOMINGO"].includes(event.date);
    case "Gratuitos":
      return event.price === "Gratuito";
    default:
      return true;
  }
}