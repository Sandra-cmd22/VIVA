import type { FastifyInstance } from "fastify";
import { EventStatus, HomeBoostStatus, Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { env } from "../env.js";
import { canViewNonPublicEvent } from "../lib/event-access.js";
import { externalLinkFieldError, parseExternalLink } from "../lib/external-link.js";
import { deleteUploadFile, saveCoverBuffer } from "../lib/upload.js";
import { resolveEventHomeBannerPackage } from "../lib/homeBoostPackages.js";
import { serializeHomeBoost } from "../lib/serializeHomeBoost.js";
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

async function parseEventMultipart(request: {
  parts: () => AsyncIterableIterator<import("@fastify/multipart").Multipart>;
}) {
  const parts = request.parts();
  const fields: Record<string, string> = {};
  let coverBuf: Buffer | null = null;
  let coverMeta: { mimetype?: string; filename?: string } = {};

  for await (const part of parts) {
    if (part.type === "file") {
      const buf = await part.toBuffer();
      if (part.fieldname === "cover" && !coverBuf) {
        coverBuf = buf;
        coverMeta = { mimetype: part.mimetype, filename: part.filename };
      }
    } else if (part.type === "field") {
      fields[part.fieldname] = String(part.value);
    }
  }

  return { fields, coverBuf, coverMeta };
}

function readEventFields(
  fields: Record<string, string>,
  user: { name: string },
  options?: { requireAll?: boolean },
) {
  const title = fields.title?.trim();
  const category = fields.category?.trim();
  const description = fields.description?.trim();
  const date = fields.date?.trim();
  const start = fields.start?.trim();
  const place = fields.place?.trim();
  const organizer = fields.organizer?.trim() || user.name;
  if (
    options?.requireAll !== false &&
    (!title || !category || !description || !date || !start || !place)
  ) {
    return { error: "Campos obrigatórios ausentes" as const };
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

  let startsAt: Date | undefined;
  let endsAt: Date | undefined;
  if (date && start) {
    startsAt = combineDateTime(date, start);
    if (fields.end?.trim()) {
      endsAt = combineDateTime(date, fields.end.trim());
    }
  }

  return {
    data: {
      title,
      category,
      description,
      place,
      organizer,
      isFree,
      priceLabel,
      latitude,
      longitude,
      startsAt,
      endsAt,
      address: fields.address?.trim() ?? "",
      contact: fields.contact?.trim() ?? "",
      externalLink: parseExternalLink(fields.link),
      family: parseBool(fields.family),
      registration: parseBool(fields.registration),
      publicEvent: parseBool(fields.publicEvent),
    },
  };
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
          { address: { contains: term, mode: "insensitive" } },
          { organizerName: { contains: term, mode: "insensitive" } },
          { description: { contains: term, mode: "insensitive" } },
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

  app.get(
    "/api/events/:id",
    { preHandler: [app.authenticateOptional] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const event = await prisma.event.findUnique({ where: { id } });
      if (!event) return reply.code(404).send({ error: "Evento não encontrado" });

      const viewer = await loadUser(request);
      if (!canViewNonPublicEvent(event, viewer)) {
        return reply.code(404).send({ error: "Evento não encontrado" });
      }
      return { event: serializeEvent(event) };
    },
  );

  app.post("/api/events", { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await loadUser(request);
    if (!user) return reply.code(401).send({ error: "Não autorizado" });

    const { fields, coverBuf, coverMeta } = await parseEventMultipart(request);

    let coverFile: string | null = null;
    try {
      if (coverBuf) {
        coverFile = await saveCoverBuffer(coverBuf, coverMeta);
      }
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : "Upload inválido" });
    }

    const parsed = readEventFields(fields, user);
    if ("error" in parsed) {
      return reply.code(400).send({ error: parsed.error });
    }
    const { data } = parsed;
    if (!data.title || !data.category || !data.description || !data.startsAt || !data.place) {
      return reply.code(400).send({ error: "Campos obrigatórios ausentes" });
    }

    const linkError = externalLinkFieldError(data.registration, fields.link);
    if (linkError) return reply.code(400).send({ error: linkError });

    const event = await prisma.event.create({
      data: {
        creatorId: user.id,
        title: data.title,
        category: data.category,
        description: data.description,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        place: data.place,
        address: data.address,
        latitude: data.latitude,
        longitude: data.longitude,
        isFree: data.isFree,
        priceLabel: data.priceLabel,
        imagePath: coverFile ?? undefined,
        organizerName: data.organizer,
        contact: data.contact,
        externalLink: data.externalLink,
        status: EventStatus.pending_approval,
        rejectionReason: null,
        family: data.family,
        registration: data.registration,
        publicEvent: data.publicEvent,
      },
    });

    return reply.code(201).send({ event: serializeEvent(event) });
  });

  app.patch("/api/events/:id", { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await loadUser(request);
    if (!user) return reply.code(401).send({ error: "Não autorizado" });

    const { id } = request.params as { id: string };
    const existing = await prisma.event.findFirst({
      where: { id, creatorId: user.id },
    });
    if (!existing) return reply.code(404).send({ error: "Evento não encontrado" });

    const { fields, coverBuf, coverMeta } = await parseEventMultipart(request);

    let nextImagePath = existing.imagePath;
    if (coverBuf) {
      try {
        const saved = await saveCoverBuffer(coverBuf, coverMeta);
        if (saved) {
          await deleteUploadFile(existing.imagePath);
          nextImagePath = saved;
        }
      } catch (err) {
        return reply.code(400).send({ error: err instanceof Error ? err.message : "Upload inválido" });
      }
    }

    const parsed = readEventFields(fields, user);
    if ("error" in parsed) {
      return reply.code(400).send({ error: parsed.error });
    }
    const { data } = parsed;
    if (!data.title || !data.category || !data.description || !data.startsAt || !data.place) {
      return reply.code(400).send({ error: "Campos obrigatórios ausentes" });
    }

    const linkError = externalLinkFieldError(data.registration, fields.link);
    if (linkError) return reply.code(400).send({ error: linkError });

    const resubmitAfterReject = existing.status === EventStatus.rejected;

    const event = await prisma.event.update({
      where: { id },
      data: {
        title: data.title,
        category: data.category,
        description: data.description,
        startsAt: data.startsAt,
        endsAt: data.endsAt ?? null,
        place: data.place,
        address: data.address,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        isFree: data.isFree,
        priceLabel: data.priceLabel,
        imagePath: nextImagePath,
        organizerName: data.organizer,
        contact: data.contact,
        externalLink: data.externalLink,
        family: data.family,
        registration: data.registration,
        publicEvent: data.publicEvent,
        ...(resubmitAfterReject
          ? { status: EventStatus.pending_approval, rejectionReason: null }
          : {}),
      },
    });

    return { event: serializeEvent(event) };
  });

  app.post("/api/events/:id/share", async (request, reply) => {
    const { id } = request.params as { id: string };
    const event = await prisma.event.findFirst({
      where: { id, status: EventStatus.published },
    });
    if (!event) return reply.code(404).send({ error: "Evento não encontrado" });

    let publicOrigin = env.appPublicUrl;
    const referer = request.headers.referer;
    if (referer) {
      try {
        publicOrigin = new URL(referer).origin;
      } catch {
        /* keep configured default */
      }
    }

    const shareUrl = `${publicOrigin}/?event=${encodeURIComponent(event.id)}`;
    return { shareUrl };
  });

  app.get("/api/me/events", { preHandler: [app.authenticate] }, async (request) => {
    const sub = request.user.sub;
    const events = await prisma.event.findMany({
      where: { creatorId: sub },
      orderBy: { createdAt: "desc" },
    });
    const eventIds = events.map((e) => e.id);
    const grouped =
      eventIds.length > 0
        ? await prisma.eventGoing.groupBy({
            by: ["eventId"],
            where: { eventId: { in: eventIds } },
            _count: { _all: true },
          })
        : [];
    const goingCountByEvent = new Map(grouped.map((g) => [g.eventId, g._count._all]));
    return {
      events: events.map((e) => ({
        ...serializeEvent(e),
        goingCount: goingCountByEvent.get(e.id) ?? 0,
      })),
    };
  });

  app.post("/api/events/:id/home-banner", { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await loadUser(request);
    if (!user) return reply.code(401).send({ error: "Não autorizado" });

    const { id } = request.params as { id: string };
    const body = (request.body ?? {}) as { days?: number };
    const days = Number(body.days);
    const pkg = resolveEventHomeBannerPackage(days);
    if (!pkg) {
      return reply.code(400).send({ error: "Escolha um pacote de 3, 5 ou 7 dias." });
    }

    const event = await prisma.event.findFirst({
      where: {
        id,
        creatorId: user.id,
        status: { in: [EventStatus.published, EventStatus.pending_approval] },
      },
    });
    if (!event) {
      return reply.code(404).send({ error: "Evento não encontrado ou não pode ser promovido." });
    }

    const now = new Date();
    const startsAt = new Date();
    const endsAt = new Date(startsAt);
    endsAt.setDate(endsAt.getDate() + pkg.days);

    await prisma.homeBannerBoost.updateMany({
      where: {
        creatorId: user.id,
        isActive: true,
        status: HomeBoostStatus.paid,
        endsAt: { gte: now },
      },
      data: { isActive: false },
    });

    const boost = await prisma.homeBannerBoost.create({
      data: {
        creatorId: user.id,
        eventId: event.id,
        days: pkg.days,
        priceCents: pkg.priceCents,
        priceLabel: pkg.priceLabel,
        bannerPath: event.imagePath,
        status: HomeBoostStatus.paid,
        isActive: true,
        startsAt,
        endsAt,
      },
      include: {
        creator: { include: { professionalProfile: true } },
        event: true,
      },
    });

    return reply.code(201).send({ boost: serializeHomeBoost(boost) });
  });
}