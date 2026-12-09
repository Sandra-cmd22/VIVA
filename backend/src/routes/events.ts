import type { FastifyInstance } from "fastify";
import { EventStatus, Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { env } from "../env.js";
import { saveCoverFile } from "../lib/upload.js";
import { serializeEvent } from "../lib/serializers.js";
import { loadUser } from "../plugins/auth.js";

function parseBool(v: string | undefined) {
  return v === "true" || v === "1";
}

function combineDateTime(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

export async function eventsRoutes(app: FastifyInstance) {
  app.get("/api/events", async (request) => {
    const q = request.query as Record<string, string | undefined>;
    const where: Prisma.EventWhereInput = {
      status: EventStatus.published,
    };
    if (q.category) where.category = q.category;
    if (q.q) {
      const term = q.q.trim();
      if (term) {
        where.OR = [
          { title: { contains: term, mode: "insensitive" } },
          { category: { contains: term, mode: "insensitive" } },
          { place: { contains: term, mode: "insensitive" } },
          { organizerName: { contains: term, mode: "insensitive" } },
        ];
      }
    }
    if (q.publicOnly === "true") where.publicEvent = true;
    if (q.freeOnly === "true") where.isFree = true;

    const events = await prisma.event.findMany({
      where,
      orderBy: { startsAt: "asc" },
    });
    return { events: events.map((e) => serializeEvent(e)) };
  });

  app.get("/api/events/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const event = await prisma.event.findFirst({
      where: {
        id,
        OR: [{ status: EventStatus.published }, { status: EventStatus.pending_approval }],
      },
    });
    if (!event) return reply.code(404).send({ error: "Evento não encontrado" });
    return { event: serializeEvent(event) };
  });

  app.post("/api/events", { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await loadUser(request);
    if (!user) return reply.code(401).send({ error: "Não autorizado" });

    const parts = request.parts();
    const fields: Record<string, string> = {};
    let filePart: import("@fastify/multipart").MultipartFile | undefined;

    for await (const part of parts) {
      if (part.type === "file" && part.fieldname === "cover") {
        filePart = part;
      } else if (part.type === "field") {
        fields[part.fieldname] = String(part.value);
      }
    }

    let coverFile: string | null = null;
    try {
      coverFile = await saveCoverFile(filePart);
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : "Upload inválido" });
    }

    const title = fields.title?.trim();
    const category = fields.category?.trim();
    const description = fields.description?.trim();
    const date = fields.date?.trim();
    const start = fields.start?.trim();
    const place = fields.place?.trim();
    const organizer = fields.organizer?.trim() || user.name;
    if (!title || !category || !description || !date || !start || !place) {
      return reply.code(400).send({ error: "Campos obrigatórios ausentes" });
    }

    const isFree = parseBool(fields.free ?? "true");
    const priceLabel = isFree ? "Gratuito" : fields.price?.trim() || "Pago";
    let latitude: number | undefined;
    let longitude: number | undefined;
    if (fields.latitude?.trim() && fields.longitude?.trim()) {
      const lat = Number(fields.latitude);
      const lng = Number(fields.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        latitude = lat;
        longitude = lng;
      }
    }
    const startsAt = combineDateTime(date, start);
    let endsAt: Date | undefined;
    if (fields.end?.trim()) {
      endsAt = combineDateTime(date, fields.end.trim());
    }

    const event = await prisma.event.create({
      data: {
        creatorId: user.id,
        title,
        category,
        description,
        startsAt,
        endsAt,
        place,
        address: fields.address?.trim() ?? "",
        latitude,
        longitude,
        isFree,
        priceLabel,
        imagePath: coverFile ?? undefined,
        organizerName: organizer,
        contact: fields.contact?.trim() ?? "",
        externalLink: fields.link?.trim() || null,
        // TODO: voltar para pending_approval quando moderação estiver ativa
        status: EventStatus.published,
        family: parseBool(fields.family),
        registration: parseBool(fields.registration),
        publicEvent: parseBool(fields.publicEvent),
      },
    });

    return reply.code(201).send({ event: serializeEvent(event) });
  });

  app.post("/api/events/:id/share", async (request, reply) => {
    const { id } = request.params as { id: string };
    const event = await prisma.event.findFirst({
      where: { id, status: EventStatus.published },
    });
    if (!event) return reply.code(404).send({ error: "Evento não encontrado" });
    const shareUrl = `${env.appPublicUrl}/?event=${event.id}`;
    return { shareUrl };
  });

  app.get("/api/me/events", { preHandler: [app.authenticate] }, async (request) => {
    const sub = request.user.sub;
    const events = await prisma.event.findMany({
      where: { creatorId: sub },
      orderBy: { createdAt: "desc" },
    });
    return { events: events.map((e) => serializeEvent(e)) };
  });
}