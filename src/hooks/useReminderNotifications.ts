import { useEffect } from "react";
import type { SavedEventItem } from "../api/saved";
import type { UserRole } from "../types/user";
import {
  getNotificationPermission,
  markReminderFired,
  notificationsPreferenceOn,
  showPwaNotification,
  wasReminderFired,
} from "../lib/pwaNotifications";

const timers = new Map<string, ReturnType<typeof setTimeout>>();

const MAX_TIMEOUT_MS = 2_147_483_647;

function clearAllReminderTimers() {
  for (const timer of timers.values()) {
    clearTimeout(timer);
  }
  timers.clear();
}

export function useReminderNotifications(role: UserRole, items: SavedEventItem[]) {
  useEffect(() => {
    clearAllReminderTimers();

    if (role === "visitor") return;
    if (!notificationsPreferenceOn() || getNotificationPermission() !== "granted") {
      return clearAllReminderTimers;
    }

    const now = Date.now();

    for (const item of items) {
      if (!item.reminderEnabled || !item.remindAt) continue;
      const at = new Date(item.remindAt).getTime();
      if (!Number.isFinite(at) || at <= now) continue;
      if (wasReminderFired(item.event.id, item.remindAt)) continue;

      const delay = Math.min(at - now, MAX_TIMEOUT_MS);
      const key = `${item.event.id}:${item.remindAt}`;

      const timer = setTimeout(() => {
        timers.delete(key);
        void showPwaNotification(`Lembrete: ${item.event.title}`, {
          body: `${item.event.day} · ${item.event.time} — ${item.event.place}`,
          tag: `viva-reminder-${item.event.id}`,
          eventId: item.event.id,
        }).then(() => markReminderFired(item.event.id, item.remindAt!));
      }, delay);

      timers.set(key, timer);
    }

    return clearAllReminderTimers;
  }, [role, items]);
}