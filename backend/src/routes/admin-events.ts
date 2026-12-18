import type { FastifyInstance } from "fastify";
import { EventStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db.js";
import { isAdminEmail } from "../lib/admin.js";
import { serializeEvent } from "../lib/serializers.js";
import { loadUser } from "../plugins/auth.js";

const moderationSchema = z.object({
  action: z.enum(["approve", "reject"]),
  reason: z.string().max(500).optional(),
});

async function requireAdmin(request: Parameters<typeof loadUser>[0], reply: import("fastify").FastifyReply) {
  const user = await loadUser(request);
  if (!user || !isAdminEmail(user.email)) {
    reply.code(403).send({ error: "Acesso restrito a administradores." });
    return null;
  }
  return user;
}

export async function adminEventsRoutes(app: FastifyInstance) {
  app.get("/api/admin/events", { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!(await requireAdmin(request, reply))) return;

    const q = request.query as { status?: string };
    const status =
      q.status === "rejected"
        ? EventStatus.rejected
        : q.status === "published"
          ? EventStatus.published
          : EventStatus.pending_approval;

    const events = await prisma.event.findMany({
      where: { status },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { events: events.map((e) => serializeEvent(e)) };
  });

  app.patch(
    "/api/admin/events/:id/moderate",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      if (!(await requireAdmin(request, reply))) return;

      const { id } = request.params as { id: string };
      const body = moderationSchema.safeParse(request.body);
      if (!body.success) {
        return reply.code(400).send({ error: "Dados inválidos", details: body.error.flatten() });
      }

      const existing = await prisma.event.findUnique({ where: { id } });
      if (!existing) return reply.code(404).send({ error: "Evento não encontrado" });

      if (body.data.action === "reject" && !body.data.reason?.trim()) {
        return reply.code(400).send({ error: "Informe o motivo da rejeição." });
      }

      const event = await prisma.event.update({
        where: { id },
        data:
          body.data.action === "approve"
            ? {
                status: EventStatus.published,
                rejectionReason: null,
              }
            : {
                status: EventStatus.rejected,
                rejectionReason: body.data.reason!.trim(),
              },
      });

      return { event: serializeEvent(event) };
    },
  );
}