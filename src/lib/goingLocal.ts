import { getToken } from "../api/client";

function scopeKey(): string | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1] ?? "")) as { sub?: string };
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

function storageKey(eventId: string) {
  const scope = scopeKey();
  if (!scope) return null;
  return `viva_going_${scope}_${eventId}`;
}

export function readLocalGoing(eventId: string): boolean | null {
  const key = storageKey(eventId);
  if (!key) return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === "1") return true;
    if (raw === "0") return false;
    return null;
  } catch {
    return null;
  }
}

export function writeLocalGoing(eventId: string, going: boolean) {
  const key = storageKey(eventId);
  if (!key) return;
  try {
    sessionStorage.setItem(key, going ? "1" : "0");
  } catch {
    /* ignore */
  }
}