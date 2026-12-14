import type { FastifyInstance } from "fastify";
import { HomeBoostStatus, UserRole } from "@prisma/client";
import { prisma } from "../db.js";
import {
  EVENT_HOME_BANNER_PACKAGES,
  HOME_BOOST_PACKAGES,
  resolveHomeBoostPackage,
} from "../lib/homeBoostPackages.js";
import { serializeHomeBoost } from "../lib/serializeHomeBoost.js";
import { saveHomeBannerBuffer } from "../lib/upload.js";
import { loadUser } from "../plugins/auth.js";

export async function homeBoostsRoutes(app: FastifyInstance) {
  app.get("/api/home-boosts/packages", async () => ({
    packages: HOME_BOOST_PACKAGES.map((p) => ({
      days: p.days,
      priceLabel: p.priceLabel,
      priceCents: p.priceCents,
    })),
  }));

  app.get("/api/home-boosts/event-packages", async () => ({
    packages: EVENT_HOME_BANNER_PACKAGES.map((p) => ({
      days: p.days,
      priceLabel: p.priceLabel,
      priceCents: p.priceCents,
    })),
  }));

  app.get("/api/home-boosts/active", async () => {
    const now = new Date();
    const rows = await prisma.homeBannerBoost.findMany({
      where: {
        status: HomeBoostStatus.paid,
        isActive: true,
        startsAt: { lte: now },
        endsAt: { gte: now },
        eventId: { not: null },
      },
      include: {
        creator: { include: { professionalProfile: true } },
        event: true,
      },
      orderBy: [{ createdAt: "desc" }, { days: "desc" }],
    });
    return { boosts: rows.map((r) => serializeHomeBoost(r)) };
  });

  app.post("/api/home-boosts", { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await loadUser(request);
    if (!user) return reply.code(401).send({ error: "Não autorizado" });
    if (user.role !== UserRole.professional) {
      return reply.code(403).send({ error: "Apenas estabelecimentos podem impulsionar o banner." });
    }

    const parts = request.parts();
    let days = 0;
    let bannerBuf: Buffer | null = null;
    let bannerMeta: { mimetype?: string; filename?: string } = {};

    for await (const part of parts) {
      if (part.type === "file") {
        const buf = await part.toBuffer();
        if (part.fieldname === "banner" && !bannerBuf) {
          bannerBuf = buf;
          bannerMeta = { mimetype: part.mimetype, filename: part.filename };
        }
      } else if (part.type === "field" && part.fieldname === "days") {
        days = Number(part.value);
      }
    }

    const pkg = resolveHomeBoostPackage(days);
    if (!pkg) {
      return reply.code(400).send({ error: "Pacote de dias inválido." });
    }

    let bannerPath: string | null;
    try {
      bannerPath = bannerBuf ? await saveHomeBannerBuffer(bannerBuf, bannerMeta) : null;
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Falha no upload do banner.",
      });
    }
    if (!bannerPath) {
      return reply.code(400).send({ error: "Envie a imagem do banner." });
    }

    const startsAt = new Date();
    const endsAt = new Date(startsAt);
    endsAt.setDate(endsAt.getDate() + pkg.days);

    await prisma.homeBannerBoost.updateMany({
      where: {
        creatorId: user.id,
        isActive: true,
        status: HomeBoostStatus.paid,
        endsAt: { gte: new Date() },
      },
      data: { isActive: false },
    });

    const boost = await prisma.homeBannerBoost.create({
      data: {
        creatorId: user.id,
        days: pkg.days,
        priceCents: pkg.priceCents,
        priceLabel: pkg.priceLabel,
        bannerPath,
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

  app.get("/api/me/home-banner-boosts", { preHandler: [app.authenticate] }, async (request) => {
    const user = await loadUser(request);
    if (!user) return { boosts: [] };
    const now = new Date();
    const rows = await prisma.homeBannerBoost.findMany({
      where: {
        creatorId: user.id,
        isActive: true,
        status: HomeBoostStatus.paid,
        endsAt: { gte: now },
      },
      include: {
        creator: { include: { professionalProfile: true } },
        event: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return { boosts: rows.map((r) => serializeHomeBoost(r)) };
  });
}