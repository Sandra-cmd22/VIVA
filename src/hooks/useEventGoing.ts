import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "viva_going_events";
export const GOING_CHANGED_EVENT = "viva_going_changed";

function readGoingIds(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const ids = JSON.parse(raw) as string[];
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

function writeGoingIds(ids: Set<string>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  window.dispatchEvent(new CustomEvent(GOING_CHANGED_EVENT));
}

export function readGoingEventIds(): string[] {
  return [...readGoingIds()];
}

export function baseGoingCount(eventId: string) {
  return 160 + (eventId.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 180);
}

export function useEventGoing(eventId: string) {
  const [going, setGoing] = useState(() => readGoingIds().has(eventId));

  useEffect(() => {
    setGoing(readGoingIds().has(eventId));
  }, [eventId]);

  const toggle = useCallback(() => {
    const ids = readGoingIds();
    if (ids.has(eventId)) ids.delete(eventId);
    else ids.add(eventId);
    writeGoingIds(ids);
    const next = ids.has(eventId);
    setGoing(next);
    return next;
  }, [eventId]);

  const count = baseGoingCount(eventId) + (going ? 1 : 0);

  return { going, toggle, count };
}

export function useGoingEventIds() {
  const [ids, setIds] = useState(() => readGoingEventIds());

  useEffect(() => {
    const sync = () => setIds(readGoingEventIds());
    sync();
    window.addEventListener(GOING_CHANGED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(GOING_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return ids;
}

export function formatGoingLabel(count: number) {
  if (count === 1) return "1 pessoa quer ir";
  return `${count} pessoas querem ir`;
}