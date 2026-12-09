import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { serializeUser } from "../lib/serializers.js";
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

export async function authRoutes(app: FastifyInstance) {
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
    if (!user || !(await verifyPassword(body.data.password, user.passwordHash))) {
      return reply.code(401).send({ error: "E-mail ou senha incorretos" });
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