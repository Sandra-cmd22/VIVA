import { shareEvent } from "../api/events";

export type ShareOutcome = "native" | "copied";

function fallbackShareUrl(eventId: string) {
  const params = new URLSearchParams({ event: eventId });
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

async function resolveShareUrl(eventId: string) {
  try {
    const { shareUrl } = await shareEvent(eventId);
    return shareUrl;
  } catch {
    return fallbackShareUrl(eventId);
  }
}

export async function shareEventLink(input: {
  eventId: string;
  title: string;
  description?: string;
}): Promise<ShareOutcome> {
  const url = await resolveShareUrl(input.eventId);
  const text =
    input.description?.trim() ||
    `Confira "${input.title}" na VIVA — eventos em Limoeiro do Norte.`;

  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: input.title, text, url });
      return "native";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
    }
  }

  if (!navigator.clipboard?.writeText) {
    throw new Error("Compartilhamento não disponível neste navegador.");
  }
  await navigator.clipboard.writeText(url);
  return "copied";
}