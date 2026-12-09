import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { serializeUser } from "../lib/serializers.js";
import { loadUser } from "../plugins/auth.js";

const patchSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  city: z.string().min(2).max(120).optional(),
  preferences: z.array(z.string()).optional(),
});

export async function usersRoutes(app: FastifyInstance) {
  app.patch("/api/users/me", { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = patchSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "Dados inválidos", details: body.error.flatten() });
    }
    const sub = request.user.sub;
    const user = await prisma.user.update({
      where: { id: sub },
      data: {
        ...(body.data.name !== undefined ? { name: body.data.name } : {}),
        ...(body.data.city !== undefined ? { city: body.data.city } : {}),
        ...(body.data.preferences !== undefined
          ? { preferences: body.data.preferences }
          : {}),
      },
      include: { professionalProfile: true },
    });
    return { user: serializeUser(user) };
  });

  app.get("/api/users/me", { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await loadUser(request);
    if (!user) return reply.code(404).send({ error: "Usuário não encontrado" });
    return { user: serializeUser(user) };
  });
}