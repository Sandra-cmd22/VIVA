import type { FastifyInstance } from "fastify";
import { EventStatus, UserRole } from "@prisma/client";
import { prisma } from "../db.js";
import { serializeCreatorListItem, serializePublicCreator } from "../lib/serializers.js";

export async function creatorsRoutes(app: FastifyInstance) {
  app.get("/api/creators", async (request) => {
    const q = request.query as { q?: string };
    const term = q.q?.trim();
    const users = await prisma.user.findMany({
      where: {
        role: UserRole.professional,
        professionalProfile: { isNot: null },
        ...(term
          ? {
              OR: [
                { name: { contains: term, mode: "insensitive" } },
                { professionalProfile: { businessName: { contains: term, mode: "insensitive" } } },
                { professionalProfile: { category: { contains: term, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: { professionalProfile: true },
      orderBy: { name: "asc" },
      take: 50,
    });
    return { creators: users.map((u) => serializeCreatorListItem(u)) };
  });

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