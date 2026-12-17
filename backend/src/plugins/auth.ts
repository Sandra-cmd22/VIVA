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
import { verifySupabaseAccessToken, supabaseAuthEnabled } from "../lib/supabase-auth.js";
import { findOrCreateUserFromSupabaseClaims } from "../lib/supabase-user.js";

function bearerToken(request: FastifyRequest): string | null {
  const raw = request.headers.authorization;
  if (!raw?.startsWith("Bearer ")) return null;
  const token = raw.slice(7).trim();
  return token || null;
}

async function authenticateBearer(
  request: FastifyRequest,
  reply: FastifyReply,
  optional: boolean,
) {
  const token = bearerToken(request);
  if (!token) {
    if (optional) return;
    return reply.code(401).send({ error: "Não autorizado" });
  }

  try {
    await request.jwtVerify();
    return;
  } catch {
    /* tenta Supabase abaixo */
  }

  if (!supabaseAuthEnabled()) {
    if (optional) return;
    return reply.code(401).send({ error: "Não autorizado" });
  }

  try {
    const claims = await verifySupabaseAccessToken(token);
    const user = await findOrCreateUserFromSupabaseClaims(claims);
    request.user = { sub: user.id, role: user.role };
  } catch {
    if (optional) return;
    return reply.code(401).send({ error: "Não autorizado" });
  }
}

export async function registerAuth(app: FastifyInstance) {
  await app.register(fastifyJwt, {
    secret: env.jwtSecret,
    sign: { expiresIn: "7d" },
  });

  app.decorate("authenticate", async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticateBearer(request, reply, false);
  });

  app.decorate("authenticateOptional", async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticateBearer(request, reply, true);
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