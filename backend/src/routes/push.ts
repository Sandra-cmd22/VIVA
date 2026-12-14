import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { env, pushPublicKey } from "../env.js";

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export async function pushRoutes(app: FastifyInstance) {
  app.get("/api/push/vapid-public-key", async () => ({
    publicKey: pushPublicKey(),
  }));

  app.put("/api/me/push-subscriptions", { preHandler: [app.authenticate] }, async (request, reply) => {
    const sub = request.user.sub;
    const parsed = subscriptionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Assinatura push inválida" });
    }
    const { endpoint, keys } = parsed.data;

    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: {
        userId: sub,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
      },
      update: {
        userId: sub,
        p256dh: keys.p256dh,
        auth: keys.auth,
      },
    });

    return reply.code(204).send();
  });

  app.delete(
    "/api/me/push-subscriptions",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const sub = request.user.sub;
      const endpoint =
        typeof request.body === "object" &&
        request.body !== null &&
        "endpoint" in request.body &&
        typeof (request.body as { endpoint: unknown }).endpoint === "string"
          ? (request.body as { endpoint: string }).endpoint
          : null;

      if (endpoint) {
        await prisma.pushSubscription.deleteMany({
          where: { userId: sub, endpoint },
        });
      } else {
        await prisma.pushSubscription.deleteMany({ where: { userId: sub } });
      }
      return reply.code(204).send();
    },
  );
}