import type { FastifyReply, FastifyRequest } from "fastify";
import type { FastifyInstance } from "fastify";
import { env } from "../env.js";
import { prisma } from "../db.js";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; role: string };
    user: { sub: string; role: string };
  }
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authenticateOptional: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

import fastifyJwt from "@fastify/jwt";

export async function registerAuth(app: FastifyInstance) {
  await app.register(fastifyJwt, {
    secret: env.jwtSecret,
    sign: { expiresIn: "7d" },
  });

  app.decorate("authenticate", async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "Não autorizado" });
    }
  });

  app.decorate("authenticateOptional", async (request: FastifyRequest) => {
    try {
      await request.jwtVerify();
    } catch {
      /* visitante */
    }
  });
}

export async function loadUser(request: FastifyRequest) {
  const sub = request.user?.sub;
  if (!sub) return null;
  return prisma.user.findUnique({
    where: { id: sub },
    include: { professionalProfile: true },
  });
}