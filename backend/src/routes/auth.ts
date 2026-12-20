import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { serializeUser } from "../lib/serializers.js";
import { verifyGoogleCredential } from "../lib/google-auth.js";
import { env, googleOAuthConfigured, supabaseConfigured } from "../env.js";
import { verifySupabaseAccessToken } from "../lib/supabase-auth.js";
import { findOrCreateUserFromSupabaseClaims } from "../lib/supabase-user.js";
import { loadUser } from "../plugins/auth.js";
import { messageFromPrismaError } from "../lib/prisma-errors.js";

const registerSchema = z.object({
  role: z.enum(["user", "professional"]),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6).max(128),
  businessName: z.string().min(2).max(160).optional(),
  category: z.string().min(2).max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const googleSchema = z.object({
  credential: z.string().min(10),
});

const supabaseSchema = z.object({
  accessToken: z.string().min(20),
});

export async function authRoutes(app: FastifyInstance) {
  app.get("/api/auth/google/config", async () => ({
    enabled: googleOAuthConfigured(),
    clientId: googleOAuthConfigured() ? env.googleClientId : null,
  }));

  app.get("/api/auth/supabase/config", async () => ({
    enabled: supabaseConfigured(),
    url: supabaseConfigured() ? env.supabaseUrl : null,
    publishableKey: supabaseConfigured() ? env.supabasePublishableKey : null,
  }));

  app.post("/api/auth/supabase", async (request, reply) => {
    if (!supabaseConfigured()) {
      return reply.code(503).send({ error: "Login com Supabase indisponível" });
    }
    const body = supabaseSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "accessToken inválido" });
    }
    let claims;
    try {
      claims = await verifySupabaseAccessToken(body.data.accessToken);
    } catch {
      return reply.code(401).send({ error: "Token Supabase inválido ou expirado" });
    }
    let user;
    try {
      user = await findOrCreateUserFromSupabaseClaims(claims);
    } catch {
      return reply.code(400).send({ error: "Conta Supabase sem e-mail utilizável" });
    }
    const token = await reply.jwtSign({ sub: user.id, role: user.role });
    return { token, user: serializeUser(user) };
  });
  app.post("/api/auth/register", async (request, reply) => {
    if (!env.databaseUrl) {
      return reply.code(503).send({ error: "Banco de dados não configurado no servidor (DATABASE_URL)." });
    }

    const body = registerSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "Dados inválidos", details: body.error.flatten() });
    }
    const data = body.data;
    if (data.role === "professional" && (!data.businessName || !data.category)) {
      return reply
        .code(400)
        .send({ error: "Perfil profissional exige businessName e category" });
    }

    try {
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing) {
        return reply.code(409).send({ error: "E-mail já cadastrado" });
      }

      const passwordHash = await hashPassword(data.password);
      const user = await prisma.user.create({
        data: {
          email: data.email,
          passwordHash,
          name: data.name,
          role: data.role,
          ...(data.role === "professional"
            ? {
                professionalProfile: {
                  create: {
                    businessName: data.businessName!,
                    category: data.category!,
                  },
                },
              }
            : {}),
        },
        include: { professionalProfile: true },
      });

      const token = await reply.jwtSign({ sub: user.id, role: user.role });
      return reply.code(201).send({ token, user: serializeUser(user) });
    } catch (err) {
      request.log.error({ err }, "Falha no cadastro");
      const prismaMsg = messageFromPrismaError(err);
      if (prismaMsg) {
        const status = prismaMsg.includes("cadastrado") ? 409 : 503;
        return reply.code(status).send({ error: prismaMsg });
      }
      return reply.code(500).send({ error: "Não foi possível criar a conta. Tente novamente." });
    }
  });

  app.post("/api/auth/login", async (request, reply) => {
    if (!env.databaseUrl) {
      return reply.code(503).send({ error: "Banco de dados não configurado no servidor (DATABASE_URL)." });
    }

    const body = loginSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "Dados inválidos" });
    }
    let user;
    try {
      user = await prisma.user.findUnique({
        where: { email: body.data.email },
        include: { professionalProfile: true },
      });
    } catch (err) {
      request.log.error({ err }, "Falha no login");
      const prismaMsg = messageFromPrismaError(err);
      return reply.code(503).send({ error: prismaMsg ?? "Serviço temporariamente indisponível." });
    }
    if (
      !user ||
      !user.passwordHash ||
      !(await verifyPassword(body.data.password, user.passwordHash))
    ) {
      return reply.code(401).send({ error: "E-mail ou senha incorretos" });
    }
    const token = await reply.jwtSign({ sub: user.id, role: user.role });
    return { token, user: serializeUser(user) };
  });

  app.post("/api/auth/google", async (request, reply) => {
    if (!env.databaseUrl) {
      return reply.code(503).send({ error: "Banco de dados não configurado no servidor (DATABASE_URL)." });
    }
    if (!googleOAuthConfigured()) {
      return reply
        .code(503)
        .send({ error: "Login com Google indisponível. Defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no backend." });
    }
    const body = googleSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "Token Google inválido" });
    }

    try {
      const profile = await verifyGoogleCredential(body.data.credential);

      let user = await prisma.user.findUnique({
        where: { email: profile.email },
        include: { professionalProfile: true },
      });
      if (!user) {
        user = await prisma.user.create({
          data: {
            email: profile.email,
            name: profile.name,
            passwordHash: null,
            role: "user",
          },
          include: { professionalProfile: true },
        });
      } else if (user.name.trim().length < 2 && profile.name) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { name: profile.name },
          include: { professionalProfile: true },
        });
      }

      const token = await reply.jwtSign({ sub: user.id, role: user.role });
      return { token, user: serializeUser(user) };
    } catch (err) {
      request.log.error({ err }, "Falha no login Google");
      if (err instanceof Error && err.message.includes("Client ID")) {
        return reply.code(401).send({ error: err.message });
      }
      if (err instanceof Error && err.message.includes("Google")) {
        return reply.code(401).send({ error: err.message });
      }
      const prismaMsg = messageFromPrismaError(err);
      if (prismaMsg) {
        return reply.code(503).send({ error: prismaMsg });
      }
      return reply.code(500).send({ error: "Não foi possível concluir o login com Google." });
    }
  });

  app.get("/api/auth/me", { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await loadUser(request);
    if (!user) return reply.code(404).send({ error: "Usuário não encontrado" });
    return { user: serializeUser(user) };
  });
}