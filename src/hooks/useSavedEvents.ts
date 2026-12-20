import { useCallback, useEffect, useState } from "react";
import {
  fetchSavedEvents,
  saveEvent,
  unsaveEvent,
  updateSavedReminder,
} from "../api/saved";
import { getToken } from "../api/client";
import type { UserRole } from "../types/user";

export function useSavedEvents(role: UserRole) {
  const [savedItems, setSavedItems] = useState<Awaited<ReturnType<typeof fetchSavedEvents>>["items"]>(
    [],
  );
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [reminders, setReminders] = useState<Record<string, { enabled: boolean; remindAt: string | null }>>(
    {},
  );

  const applyItems = useCallback(
    (items: Awaited<ReturnType<typeof fetchSavedEvents>>["items"]) => {
      setSavedItems(items);
      setSavedIds(items.map((item) => item.event.id));
      const next: Record<string, { enabled: boolean; remindAt: string | null }> = {};
      for (const item of items) {
        next[item.event.id] = {
          enabled: item.reminderEnabled,
          remindAt: item.remindAt,
        };
      }
      setReminders(next);
    },
    [],
  );

  const reload = useCallback(async () => {
    if (!getToken()) {
      setSavedItems([]);
      setSavedIds([]);
      setReminders({});
      return;
    }
    try {
      const { items } = await fetchSavedEvents();
      applyItems(items);
    } catch {
      setSavedItems([]);
      setSavedIds([]);
      setReminders({});
    }
  }, [applyItems]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const toggleFavorite = useCallback(
    async (id: string) => {
      const isSaved = savedIds.includes(id);
      if (isSaved) {
        await unsaveEvent(id);
      } else {
        await saveEvent(id);
      }
      await reload();
    },
    [reload, savedIds],
  );

  const toggleReminder = useCallback(
    async (id: string) => {
      const next = !(reminders[id]?.enabled ?? false);
      if (!savedIds.includes(id)) {
        await saveEvent(id, { reminderEnabled: next });
      } else {
        await updateSavedReminder(id, next);
      }
      await reload();
    },
    [reload, reminders, savedIds],
  );

  const hasReminder = useCallback((id: string) => reminders[id]?.enabled ?? false, [reminders]);

  const getRemindAt = useCallback((id: string) => reminders[id]?.remindAt ?? null, [reminders]);

  return {
    savedItems,
    savedIds,
    reload,
    toggleFavorite,
    toggleReminder,
    hasReminder,
    getRemindAt,
  };
}