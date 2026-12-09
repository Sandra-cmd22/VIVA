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

const app = Fastify({ logger: true });

await ensureUploadDir();

await app.register(cors, {
  origin: true,
  credentials: true,
});

await app.register(multipart, {
  limits: { fileSize: 8 * 1024 * 1024 },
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

app.get("/api/health", async () => ({ ok: true }));

try {
  await app.listen({ port: env.port, host: env.host });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}