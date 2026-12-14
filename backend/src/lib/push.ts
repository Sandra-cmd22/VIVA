import { sendNotification, setVapidDetails } from "web-push";
import { env } from "../env.js";

let configured = false;

export function pushConfigured(): boolean {
  return Boolean(env.vapidPublicKey && env.vapidPrivateKey);
}

export function ensurePushConfigured() {
  if (configured || !pushConfigured()) return;
  setVapidDetails(env.vapidSubject, env.vapidPublicKey!, env.vapidPrivateKey!);
  configured = true;
}

export type PushPayload = {
  title: string;
  body: string;
  url: string;
};

export async function sendPushNotification(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
): Promise<{ ok: true } | { ok: false; statusCode?: number; gone?: boolean }> {
  if (!pushConfigured()) return { ok: false };
  ensurePushConfigured();
  try {
    await sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 24 },
    );
    return { ok: true };
  } catch (err: unknown) {
    const statusCode =
      err && typeof err === "object" && "statusCode" in err
        ? Number((err as { statusCode: number }).statusCode)
        : undefined;
    return { ok: false, statusCode, gone: statusCode === 404 || statusCode === 410 };
  }
}