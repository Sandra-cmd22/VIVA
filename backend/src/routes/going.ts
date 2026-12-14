import type { FastifyInstance } from "fastify";
import { EventStatus } from "@prisma/client";
import { prisma } from "../db.js";

async function eventOpenForGoing(eventId: string) {
  return prisma.event.findFirst({
    where: {
      id: eventId,
      OR: [{ status: EventStatus.published }, { status: EventStatus.pending_approval }],
    },
  });
}

export async function goingRoutes(app: FastifyInstance) {
  app.get(
    "/api/events/:eventId/going",
    { preHandler: [app.authenticateOptional] },
    async (request, reply) => {
      const { eventId } = request.params as { eventId: string };
      const event = await eventOpenForGoing(eventId);
      if (!event) return reply.code(404).send({ error: "Evento não encontrado" });

      reply.header("Cache-Control", "no-store");
      const count = await prisma.eventGoing.count({ where: { eventId } });
      let going = false;
      const sub = request.user?.sub;
      if (sub) {
        const row = await prisma.eventGoing.findUnique({
          where: { userId_eventId: { userId: sub, eventId } },
        });
        going = Boolean(row);
      }
      return { count, going };
    },
  );

  app.put("/api/events/:eventId/going", { preHandler: [app.authenticate] }, async (request, reply) => {
    const sub = request.user.sub;
    const { eventId } = request.params as { eventId: string };
    const event = await eventOpenForGoing(eventId);
    if (!event) return reply.code(404).send({ error: "Evento não encontrado" });

    reply.header("Cache-Control", "no-store");
    await prisma.eventGoing.upsert({
      where: { userId_eventId: { userId: sub, eventId } },
      create: { userId: sub, eventId },
      update: {},
    });

    const count = await prisma.eventGoing.count({ where: { eventId } });
    return { count, going: true };
  });

  app.delete(
    "/api/events/:eventId/going",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const sub = request.user.sub;
      const { eventId } = request.params as { eventId: string };
      reply.header("Cache-Control", "no-store");
      await prisma.eventGoing.deleteMany({ where: { userId: sub, eventId } });
      const event = await eventOpenForGoing(eventId);
      const count = event
        ? await prisma.eventGoing.count({ where: { eventId } })
        : 0;
      return reply.send({ count, going: false });
    },
  );

  app.get("/api/me/going-events", { preHandler: [app.authenticate] }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const sub = request.user.sub;
    const rows = await prisma.eventGoing.findMany({
      where: { userId: sub },
      select: { eventId: true },
      orderBy: { createdAt: "desc" },
    });
    return { eventIds: rows.map((r) => r.eventId) };
  });
}