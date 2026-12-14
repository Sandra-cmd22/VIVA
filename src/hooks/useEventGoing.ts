import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchEventGoing,
  fetchMyGoingEventIds,
  markEventGoing,
  unmarkEventGoing,
} from "../api/going";
import { getToken } from "../api/client";
import { readLocalGoing, writeLocalGoing } from "../lib/goingLocal";
import type { UserRole } from "../types/user";

export const GOING_CHANGED_EVENT = "viva_going_changed";

export type GoingChangedDetail = {
  eventId: string;
  count: number;
  going: boolean;
};

function notifyGoingChanged(detail: GoingChangedDetail) {
  window.dispatchEvent(new CustomEvent(GOING_CHANGED_EVENT, { detail }));
}

export function useEventGoing(eventId: string) {
  const [going, setGoing] = useState(() =>
    eventId ? (readLocalGoing(eventId) ?? false) : false,
  );
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const goingRef = useRef(going);
  const countRef = useRef(count);
  const loadGenRef = useRef(0);
  const togglingRef = useRef(false);

  goingRef.current = going;
  countRef.current = count;

  const applyGoing = useCallback((nextGoing: boolean, nextCount: number) => {
    setGoing(nextGoing);
    setCount(nextCount);
    if (eventId) writeLocalGoing(eventId, nextGoing);
  }, [eventId]);

  const reload = useCallback(async () => {
    if (!eventId) {
      setGoing(false);
      setCount(0);
      setLoading(false);
      return;
    }
    const gen = ++loadGenRef.current;
    setLoading(true);
    try {
      const [data, mine] = await Promise.all([
        fetchEventGoing(eventId),
        getToken()
          ? fetchMyGoingEventIds().catch(() => ({ eventIds: [] as string[] }))
          : Promise.resolve({ eventIds: [] as string[] }),
      ]);
      if (gen !== loadGenRef.current) return;
      const fromList = mine.eventIds.includes(eventId);
      const mergedGoing = data.going || fromList;
      applyGoing(mergedGoing, data.count);
    } catch {
      if (gen !== loadGenRef.current) return;
      const cached = readLocalGoing(eventId);
      if (cached !== null) setGoing(cached);
    } finally {
      if (gen === loadGenRef.current) setLoading(false);
    }
  }, [eventId, applyGoing]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<GoingChangedDetail>).detail;
      if (!detail?.eventId || detail.eventId !== eventId) return;
      loadGenRef.current += 1;
      applyGoing(detail.going, detail.count);
    };
    window.addEventListener(GOING_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(GOING_CHANGED_EVENT, onChange);
  }, [eventId, applyGoing]);

  const toggle = useCallback(async () => {
    if (!eventId) return false;
    if (!getToken()) return false;
    if (togglingRef.current) return false;

    const wasGoing = goingRef.current;
    const next = !wasGoing;

    loadGenRef.current += 1;
    togglingRef.current = true;
    setToggling(true);

    try {
      const data = next ? await markEventGoing(eventId) : await unmarkEventGoing(eventId);
      applyGoing(data.going, data.count);
      notifyGoingChanged({
        eventId,
        count: data.count,
        going: data.going,
      });
      return true;
    } catch (error) {
      applyGoing(wasGoing, countRef.current);
      throw error;
    } finally {
      togglingRef.current = false;
      setToggling(false);
    }
  }, [eventId, applyGoing]);

  return { going, toggle, count, loading, toggling };
}

export function useGoingEventIds(role: UserRole) {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    if (role === "visitor") {
      setIds([]);
      return;
    }
    const sync = () => {
      void fetchMyGoingEventIds()
        .then(({ eventIds }) => setIds(eventIds))
        .catch(() => setIds([]));
    };
    sync();
    window.addEventListener(GOING_CHANGED_EVENT, sync);
    return () => window.removeEventListener(GOING_CHANGED_EVENT, sync);
  }, [role]);

  return ids;
}

export function formatGoingLabel(count: number) {
  if (count === 1) return "1 pessoa quer ir";
  return `${count} pessoas querem ir`;
}