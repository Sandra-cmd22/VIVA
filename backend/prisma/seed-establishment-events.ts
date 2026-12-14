import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { PrismaClient, EventStatus, type Prisma } from "@prisma/client";
import "dotenv/config";
import {
  extFromImageBuffer,
  fetchGooglePlacePhoto,
  loadLocalEstablishmentCover,
} from "./lib/googlePlacePhoto.js";
import { ensureUploadDir } from "../src/lib/upload.js";
import { env } from "../src/env.js";
import fs from "node:fs/promises";
import path from "node:path";

const prisma = new PrismaClient();
const __dirname = dirname(fileURLToPath(import.meta.url));

type EstPayload = {
  estabelecimentos: {
    id: number;
    nome: string;
    endereco: string;
    telefone: string | null;
    google_place_id: string | null;
  }[];
};

type EventSeed = {
  sourceId: number;
  title: string;
  category: string;
  description: string;
  daysFromNow: number;
  hour: number;
  minute: number;
  featured?: boolean;
  sponsored?: boolean;
  publicEvent?: boolean;
  family?: boolean;
};

function startsAtFromSeed(e: EventSeed) {
  const d = new Date();
  d.setDate(d.getDate() + e.daysFromNow);
  d.setHours(e.hour, e.minute, 0, 0);
  return d;
}

function establishmentFromPrefs(preferences: Prisma.JsonValue): { sourceId?: number } | null {
  if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) return null;
  const est = (preferences as { establishment?: { sourceId?: number } }).establishment;
  return est ?? null;
}

async function resolveCover(
  sourceId: number,
  placeId: string | null,
  mapsKey: string | undefined,
): Promise<string | null> {
  let buf: Buffer | null = null;
  if (mapsKey && placeId) {
    try {
      buf = await fetchGooglePlacePhoto(placeId, mapsKey);
    } catch {
      buf = null;
    }
  }
  if (!buf) {
    buf = await loadLocalEstablishmentCover(join(__dirname, "data"), sourceId);
  }
  if (!buf) return null;

  await ensureUploadDir();
  const filename = `${randomUUID()}${extFromImageBuffer(buf)}`;
  await fs.writeFile(path.join(env.uploadDir, filename), buf);
  return filename;
}

export async function seedEstablishmentEvents() {
  const estRaw = readFileSync(join(__dirname, "data/estabelecimentos-limoeiro.json"), "utf8");
  const estData = JSON.parse(estRaw) as EstPayload;
  const bySourceId = new Map(estData.estabelecimentos.map((e) => [e.id, e]));

  const eventsRaw = readFileSync(join(__dirname, "data/eventos-estabelecimentos.json"), "utf8");
  const eventSeeds = JSON.parse(eventsRaw) as EventSeed[];

  const mapsKey = process.env.GOOGLE_MAPS_API_KEY?.trim() || undefined;

  const professionals = await prisma.user.findMany({
    where: { role: "professional" },
    include: { professionalProfile: true },
  });

  const creatorBySource = new Map<number, (typeof professionals)[0]>();
  for (const user of professionals) {
    const est = establishmentFromPrefs(user.preferences);
    if (est?.sourceId != null) creatorBySource.set(est.sourceId, user);
  }

  let created = 0;
  let withPhoto = 0;

  for (const spec of eventSeeds) {
    const creator = creatorBySource.get(spec.sourceId);
    const placeMeta = bySourceId.get(spec.sourceId);
    if (!creator || !placeMeta) {
      console.warn(`Ignorando evento "${spec.title}": estabelecimento ${spec.sourceId} não encontrado.`);
      continue;
    }

    const imagePath = await resolveCover(spec.sourceId, placeMeta.google_place_id, mapsKey);

    const existing = await prisma.event.findFirst({
      where: { creatorId: creator.id, title: spec.title },
    });
    if (existing) {
      if (imagePath && !existing.imagePath) {
        await prisma.event.update({
          where: { id: existing.id },
          data: { imagePath },
        });
        withPhoto += 1;
        console.log(`↻ Foto anexada: ${spec.title}`);
      } else {
        console.log(`Já existe: ${spec.title}`);
      }
      continue;
    }

    if (imagePath) withPhoto += 1;

    await prisma.event.create({
      data: {
        creatorId: creator.id,
        title: spec.title,
        category: spec.category,
        description: spec.description,
        startsAt: startsAtFromSeed(spec),
        place: creator.professionalProfile?.businessName ?? creator.name,
        address: placeMeta.endereco,
        isFree: true,
        priceLabel: "Gratuito",
        organizerName: creator.professionalProfile?.businessName ?? creator.name,
        contact: placeMeta.telefone ?? "",
        status: EventStatus.published,
        featured: spec.featured ?? false,
        sponsored: spec.sponsored ?? false,
        publicEvent: spec.publicEvent ?? false,
        family: spec.family ?? false,
        imagePath,
        imageFallback: spec.sourceId % 11,
      },
    });
    created += 1;
    console.log(`+ ${spec.title}${imagePath ? " (foto)" : " (sem foto Google)"}`);
  }

  console.log("——— Eventos dos estabelecimentos ———");
  console.log(`Criados: ${created}`);
  console.log(`Com imagem: ${withPhoto}`);
  if (!mapsKey && withPhoto < created) {
    console.log(
      "Dica: defina GOOGLE_MAPS_API_KEY no backend/.env (Places API) e rode de novo, ou coloque arquivos em prisma/data/covers/estab-{id}.jpg",
    );
  }

  return { created, withPhoto };
}

const isDirect = process.argv[1]?.includes("seed-establishment-events");
if (isDirect) {
  seedEstablishmentEvents()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}