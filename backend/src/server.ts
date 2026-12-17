import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { env } from "./env.js";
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
import { dispatchDueReminders, startReminderDispatcher } from "./lib/reminderDispatcher.js";
import { pushConfigured } from "./lib/push.js";

const app = Fastify({ logger: true });

await ensureUploadDir();

await app.register(cors, {
  origin: true,
  credentials: true,
});

await app.register(multipart, {
  limits: { fileSize: 20 * 1024 * 1024 },
});

await registerAuth(app);

await app.register(fastifyStatic, {
  root: env.uploadDir,
  prefix: "/uploads/",
  decorateReply: false,
});

await app.register(authRoutes);
await app.register(usersRoutes);
await app.register(eventsRoutes);
await app.register(savedRoutes);
await app.register(creatorsRoutes);
await app.register(homeBoostsRoutes);
await app.register(pushRoutes);
await app.register(goingRoutes);
app.get("/api/health", async () => ({ ok: true, push: pushConfigured() }));

app.get("/api/cron/reminders", async (request, reply) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.authorization !== `Bearer ${secret}`) {
    return reply.code(401).send({ error: "Unauthorized" });
  }
  await dispatchDueReminders(app.log);
  return { ok: true };
});

const onVercel = Boolean(process.env.VERCEL);

try {
  await app.listen({ port: env.port, host: env.host });
  if (!onVercel) {
    startReminderDispatcher(app.log);
  }
} catch (err) {
  app.log.error(err);
  process.exit(1);
}