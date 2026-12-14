import type { FastifyBaseLogger } from "fastify";
import { prisma } from "../db.js";
import { pushConfigured, sendPushNotification } from "./push.js";
import { env } from "../env.js";

function formatEventWhen(startsAt: Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Fortaleza",
  }).format(startsAt);
}

export async function dispatchDueReminders(log: FastifyBaseLogger) {
  if (!pushConfigured()) return;

  const now = new Date();
  const due = await prisma.savedEvent.findMany({
    where: {
      reminderEnabled: true,
      remindAt: { lte: now },
      reminderNotifiedAt: null,
    },
    include: {
      event: true,
      user: {
        include: { pushSubscriptions: true },
      },
    },
    take: 50,
  });

  for (const row of due) {
    const eventId = row.eventId;
    const url = `${env.appPublicUrl}/?event=${encodeURIComponent(eventId)}`;
    const payload = {
      title: `Lembrete: ${row.event.title}`,
      body: `${formatEventWhen(row.event.startsAt)} — ${row.event.place}`,
      url,
    };

    const subs = row.user.pushSubscriptions;
    if (subs.length === 0) {
      continue;
    }

    let anySuccess = false;
    for (const sub of subs) {
      const result = await sendPushNotification(sub, payload);
      if (result.ok) {
        anySuccess = true;
      } else if (result.gone) {
        await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
      }
    }

    if (anySuccess) {
      await prisma.savedEvent.update({
        where: { userId_eventId: { userId: row.userId, eventId: row.eventId } },
        data: { reminderNotifiedAt: now },
      });
      log.info({ eventId, userId: row.userId }, "Lembrete push enviado");
    }
  }
}

export function startReminderDispatcher(log: FastifyBaseLogger) {
  const tick = () => {
    void dispatchDueReminders(log).catch((err) => log.error(err, "Falha ao enviar lembretes"));
  };
  tick();
  const interval = setInterval(tick, 60_000);
  return () => clearInterval(interval);
}