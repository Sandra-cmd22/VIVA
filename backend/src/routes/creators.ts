import type { FastifyInstance } from "fastify";
import { EventStatus } from "@prisma/client";
import { prisma } from "../db.js";
import { serializePublicCreator } from "../lib/serializers.js";

export async function creatorsRoutes(app: FastifyInstance) {
  app.get("/api/creators/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const user = await prisma.user.findUnique({
      where: { id },
      include: { professionalProfile: true },
    });
    if (!user) {
      return reply.code(404).send({ error: "Perfil não encontrado" });
    }

    const events = await prisma.event.findMany({
      where: { creatorId: id, status: EventStatus.published },
      orderBy: { startsAt: "asc" },
    });

    return { creator: serializePublicCreator(user, events) };
  });
}