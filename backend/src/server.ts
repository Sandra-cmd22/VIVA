import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { env, objectStorageConfigured } from "./env.js";
import { prisma } from "./db.js";
import { ensureUploadDir } from "./lib/upload.js";
import { registerAuth } from "./plugins/auth.js";
import { authRoutes } from "./routes/auth.js";
import { usersRoutes } from "./routes/users.js";
import { eventsRoutes } from "./routes/events.js";
import { savedRoutes } from "./routes/saved.js";
import { creatorsRoutes } from "./routes/creators.js";
import { homeBoostsRoutes } from "./routes/homeBoosts.js";
import { pushRoutes } from "./routes/push.js";
import { goingRoutes } from "./routes/going.js";
import { adminEventsRoutes } from "./routes/admin-events.js";
import { dispatchDueReminders, startReminderDispatcher } from "./lib/reminderDispatcher.js";
import { pushConfigured } from "./lib/push.js";

const app = Fastify({ logger: true });
const onVercel = Boolean(process.env.VERCEL);

app.setErrorHandler((err, request, reply) => {
  request.log.error({ err }, "Erro não tratado");
  if (reply.sent) return;
  const status = typeof err.statusCode === "number" && err.statusCode >= 400 ? err.statusCode : 500;
  void reply.code(status).send({
    error: status >= 500 ? "Erro interno do servidor." : err.message,
  });
});

try {
  await ensureUploadDir();
} catch (err) {
  app.log.warn({ err }, "Não foi possível criar pasta de uploads");
}

await app.register(cors, {
  origin: true,
  credentials: true,
});

await app.register(multipart, {
  limits: { fileSize: 20 * 1024 * 1024 },
});

await registerAuth(app);

const serveLocalUploads = !onVercel || !objectStorageConfigured();
if (serveLocalUploads) {
  try {
    await app.register(fastifyStatic, {
      root: env.uploadDir,
      prefix: "/uploads/",
      decorateReply: false,
    });
  } catch (err) {
    app.log.warn({ err }, "Servir /uploads indisponível neste ambiente");
  }
}

await app.register(authRoutes);
await app.register(usersRoutes);
await app.register(eventsRoutes);
await app.register(savedRoutes);
await app.register(creatorsRoutes);
await app.register(homeBoostsRoutes);
await app.register(pushRoutes);
await app.register(goingRoutes);
await app.register(adminEventsRoutes);

app.get("/api/health", async () => {
  let database = false;
  if (env.databaseUrl) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      database = true;
    } catch {
      database = false;
    }
  }
  return {
    ok: database,
    push: pushConfigured(),
    database,
    storage: objectStorageConfigured(),
    vercel: onVercel,
  };
});

app.get("/api/cron/reminders", async (request, reply) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.authorization !== `Bearer ${secret}`) {
    return reply.code(401).send({ error: "Unauthorized" });
  }
  await dispatchDueReminders(app.log);
  return { ok: true };
});

await app.ready();

const listenPort = Number(process.env.PORT ?? env.port);
const listenHost = onVercel ? "0.0.0.0" : env.host;

if (onVercel) {
  try {
    await app.listen({ port: listenPort, host: listenHost });
  } catch (err) {
    app.log.warn({ err }, "listen() indisponível no runtime serverless; app permanece pronto via ready()");
  }
} else {
  try {
    await app.listen({ port: listenPort, host: listenHost });
    startReminderDispatcher(app.log);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

export { app };
export default app;