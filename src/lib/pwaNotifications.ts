import { fetchVapidPublicKey, registerPushSubscription, unregisterPushSubscription } from "../api/push";
import { getToken } from "../api/client";

export const NOTIFICATIONS_PREF_KEY = "viva_notifications";
const FIRED_KEY_PREFIX = "viva_notify_fired_";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export function isPushSupported(): boolean {
  return (
    isNotificationSupported() &&
    "PushManager" in window &&
    typeof ServiceWorkerRegistration !== "undefined"
  );
}

export function notificationsPreferenceOn(): boolean {
  if (typeof localStorage === "undefined") return false;
  return localStorage.getItem(NOTIFICATIONS_PREF_KEY) !== "off";
}

export function setNotificationsPreference(on: boolean) {
  localStorage.setItem(NOTIFICATIONS_PREF_KEY, on ? "on" : "off");
}

export function isNotificationSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator
  );
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (!isNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (!isNotificationSupported()) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  return Notification.requestPermission();
}

export type EnsureNotificationsResult =
  | { ok: true }
  | { ok: false; reason: "unsupported" | "disabled" | "denied" | "default" };

/** Pede permissão do sistema quando o usuário ativa notificações no app. */
export async function ensureNotificationsForUser(
  options?: { requirePreference?: boolean },
): Promise<EnsureNotificationsResult> {
  const requirePreference = options?.requirePreference ?? true;
  if (requirePreference && !notificationsPreferenceOn()) {
    return { ok: false, reason: "disabled" };
  }
  if (!isNotificationSupported()) {
    return { ok: false, reason: "unsupported" };
  }
  const perm = await requestNotificationPermission();
  if (perm === "unsupported") return { ok: false, reason: "unsupported" };
  if (perm === "denied") return { ok: false, reason: "denied" };
  if (perm !== "granted") return { ok: false, reason: "default" };
  await navigator.serviceWorker.ready;
  if (getToken()) {
    await syncPushSubscriptionWithServer().catch(() => {});
  }
  return { ok: true };
}

/** Registra este dispositivo no servidor para Web Push (lembretes com app fechado). */
export async function syncPushSubscriptionWithServer(): Promise<void> {
  if (!isPushSupported() || Notification.permission !== "granted" || !getToken()) return;

  const { publicKey } = await fetchVapidPublicKey();
  if (!publicKey) return;

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;

  await registerPushSubscription({
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
  });
}

export async function removePushSubscriptionFromServer(): Promise<void> {
  if (!isPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();
      if (getToken()) {
        await unregisterPushSubscription(endpoint);
      }
    } else if (getToken()) {
      await unregisterPushSubscription();
    }
  } catch {
    /* ignore */
  }
}

export function reminderFiredKey(eventId: string, remindAt: string) {
  return `${FIRED_KEY_PREFIX}${eventId}:${remindAt}`;
}

export function markReminderFired(eventId: string, remindAt: string) {
  localStorage.setItem(reminderFiredKey(eventId, remindAt), "1");
}

export function wasReminderFired(eventId: string, remindAt: string) {
  return localStorage.getItem(reminderFiredKey(eventId, remindAt)) === "1";
}

export async function showPwaNotification(
  title: string,
  options?: NotificationOptions & { eventId?: string },
): Promise<void> {
  if (!isNotificationSupported() || Notification.permission !== "granted") return;
  if (!notificationsPreferenceOn()) return;

  const { eventId, ...rest } = options ?? {};
  const registration = await navigator.serviceWorker.ready;
  const url = eventId ? `/?event=${encodeURIComponent(eventId)}` : "/";

  await registration.showNotification(title, {
    icon: "/favicon.png",
    badge: "/favicon.png",
    lang: "pt-BR",
    vibrate: [120, 60, 120],
    ...rest,
    data: {
      url,
      ...(typeof rest.data === "object" && rest.data !== null ? rest.data : {}),
    },
  });
}

export function ensureNotificationsPreferenceMessage(result: EnsureNotificationsResult): string | null {
  switch (result.reason) {
    case "unsupported":
      return "Este navegador não suporta notificações. Instale o VIVA na tela inicial (PWA).";
    case "denied":
      return "Permissão bloqueada. Ative notificações do VIVA nas configurações do celular.";
    case "default":
      return "Permita notificações quando o sistema solicitar.";
    case "disabled":
      return null;
    default:
      return null;
  }
}