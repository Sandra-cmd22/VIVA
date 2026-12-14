import { apiRequest } from "./client";

export function fetchVapidPublicKey() {
  return apiRequest<{ publicKey: string | null }>("/push/vapid-public-key");
}

export type PushSubscriptionJson = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export function registerPushSubscription(subscription: PushSubscriptionJson) {
  return apiRequest<void>("/me/push-subscriptions", {
    method: "PUT",
    auth: true,
    body: JSON.stringify(subscription),
  });
}

export function unregisterPushSubscription(endpoint?: string) {
  return apiRequest<void>("/me/push-subscriptions", {
    method: "DELETE",
    auth: true,
    body: JSON.stringify(endpoint ? { endpoint } : {}),
  });
}