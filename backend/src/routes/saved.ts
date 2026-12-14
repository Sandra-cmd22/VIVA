import type { FastifyInstance } from "fastify";
import { EventStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db.js";
import { computeRemindAt } from "../lib/reminders.js";
import { serializeEvent } from "../lib/serializers.js";

const savedBodySchema = z.object({
  reminderEnabled: z.boolean().optional(),
});

function serializeSavedRow(row: { reminderEnabled: boolean; remindAt: Date | null; event: Parameters<typeof serializeEvent>[0] }) {
  return {
    event: serializeEvent(row.event),
    reminderEnabled: row.reminderEnabled,
    remindAt: row.remindAt?.toISOString() ?? null,
  };
}

async function applyReminder(eventId: string, reminderEnabled: boolean) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, status: EventStatus.published },
  });
  if (!event) {
    return { reminderEnabled: false, remindAt: null as Date | null, reminderNotifiedAt: null };
  }
  if (!reminderEnabled) {
    return { reminderEnabled: false, remindAt: null as Date | null, reminderNotifiedAt: null };
  }
  return {
    reminderEnabled: true,
    remindAt: computeRemindAt(event.startsAt),
    reminderNotifiedAt: null,
  };
}

export async function savedRoutes(app: FastifyInstance) {
  app.get("/api/me/saved-events", { preHandler: [app.authenticate] }, async (request) => {
    const sub = request.user.sub;
    const rows = await prisma.savedEvent.findMany({
      where: { userId: sub },
      include: { event: true },
      orderBy: { createdAt: "desc" },
    });
    const items = rows
      .filter((r) => r.event.status === EventStatus.published)
      .map((r) => serializeSavedRow(r));
    return { items };
  });

  app.put("/api/me/saved-events/:eventId", { preHandler: [app.authenticate] }, async (request, reply) => {
    const sub = request.user.sub;
    const { eventId } = request.params as { eventId: string };
    const parsed = savedBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ error: "Dados inválidos" });
    }

    const event = await prisma.event.findFirst({
      where: { id: eventId, status: EventStatus.published },
    });
    if (!event) return reply.code(404).send({ error: "Evento não encontrado" });

    const reminder = parsed.data.reminderEnabled
      ? await applyReminder(eventId, true)
      : { reminderEnabled: false, remindAt: null as Date | null, reminderNotifiedAt: null };

    await prisma.savedEvent.upsert({
      where: { userId_eventId: { userId: sub, eventId } },
      create: {
        userId: sub,
        eventId,
        reminderEnabled: reminder.reminderEnabled,
        remindAt: reminder.remindAt,
      },
      update: {
        ...(parsed.data.reminderEnabled !== undefined ? reminder : {}),
      },
    });
    return reply.code(204).send();
  });

  app.patch("/api/me/saved-events/:eventId", { preHandler: [app.authenticate] }, async (request, reply) => {
    const sub = request.user.sub;
    const { eventId } = request.params as { eventId: string };
    const parsed = savedBodySchema.safeParse(request.body);
    if (!parsed.success || parsed.data.reminderEnabled === undefined) {
      return reply.code(400).send({ error: "Informe reminderEnabled" });
    }

    const existing = await prisma.savedEvent.findUnique({
      where: { userId_eventId: { userId: sub, eventId } },
    });
    const reminder = await applyReminder(eventId, parsed.data.reminderEnabled);

    if (!existing) {
      const event = await prisma.event.findFirst({
        where: { id: eventId, status: EventStatus.published },
      });
      if (!event) return reply.code(404).send({ error: "Evento não encontrado" });
      await prisma.savedEvent.create({
        data: {
          userId: sub,
          eventId,
          reminderEnabled: reminder.reminderEnabled,
          remindAt: reminder.remindAt,
        },
      });
      const row = await prisma.savedEvent.findUnique({
        where: { userId_eventId: { userId: sub, eventId } },
        include: { event: true },
      });
      if (!row) return reply.code(500).send({ error: "Falha ao salvar lembrete" });
      return { item: serializeSavedRow(row) };
    }
    await prisma.savedEvent.update({
      where: { userId_eventId: { userId: sub, eventId } },
      data: reminder,
    });

    const row = await prisma.savedEvent.findUnique({
      where: { userId_eventId: { userId: sub, eventId } },
      include: { event: true },
    });
    if (!row || row.event.status !== EventStatus.published) {
      return reply.code(404).send({ error: "Evento não encontrado" });
    }
    return { item: serializeSavedRow(row) };
  });

  app.delete(
    "/api/me/saved-events/:eventId",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const sub = request.user.sub;
      const { eventId } = request.params as { eventId: string };
      await prisma.savedEvent.deleteMany({
        where: { userId: sub, eventId },
      });
      return reply.code(204).send();
    },
  );
}