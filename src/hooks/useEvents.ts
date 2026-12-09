import { useCallback, useEffect, useState } from "react";
import { fetchEvent, fetchEvents } from "../api/events";
import type { EventItem } from "../types/event";

export function useEvents(query?: string) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { events: list } = await fetchEvents(query ? { q: query } : undefined);
      setEvents(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar eventos");
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { events, loading, error, reload, setEvents };
}

export async function loadEventById(id: string) {
  const { event } = await fetchEvent(id);
  return event;
}