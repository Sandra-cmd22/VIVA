import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { serializeUser } from "../lib/serializers.js";
import { verifyGoogleCredential } from "../lib/google-auth.js";
import { env, googleOAuthConfigured } from "../env.js";
import { loadUser } from "../plugins/auth.js";

const registerSchema = z.object({
  role: z.enum(["user", "professional"]),
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(128),
  businessName: z.string().min(2).max(160).optional(),
  category: z.string().min(2).max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const googleSchema = z.object({
  credential: z.string().min(10),
});

export async function authRoutes(app: FastifyInstance) {
  app.get("/api/auth/google/config", async () => ({
    enabled: googleOAuthConfigured(),
    clientId: googleOAuthConfigured() ? env.googleClientId : null,
  }));
  app.post("/api/auth/register", async (request, reply) => {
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

    const existing = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
    if (existing) {
      return reply.code(409).send({ error: "E-mail já cadastrado" });
    }

    const passwordHash = await hashPassword(data.password);
    const user = await prisma.user.create({
      data: {
        email: data.email.toLowerCase(),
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
  });

  app.post("/api/auth/login", async (request, reply) => {
    const body = loginSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "Dados inválidos" });
    }
    const user = await prisma.user.findUnique({
      where: { email: body.data.email.toLowerCase() },
      include: { professionalProfile: true },
    });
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
    if (!googleOAuthConfigured()) {
      return reply.code(503).send({ error: "Login com Google indisponível" });
    }
    const body = googleSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "Token Google inválido" });
    }
    let profile;
    try {
      profile = await verifyGoogleCredential(body.data.credential);
    } catch {
      return reply.code(401).send({ error: "Não foi possível validar o login com Google" });
    }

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
  });

  app.get("/api/auth/me", { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await loadUser(request);
    if (!user) return reply.code(404).send({ error: "Usuário não encontrado" });
    return { user: serializeUser(user) };
  });
}