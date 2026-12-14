import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient, UserRole } from "@prisma/client";
import { hashPassword } from "../src/lib/password.js";
import { seedEstablishmentEvents } from "./seed-establishment-events.js";

const prisma = new PrismaClient();

const __dirname = dirname(fileURLToPath(import.meta.url));

type EstabelecimentoJson = {
  id: number;
  nome: string;
  categoria: string;
  endereco: string;
  telefone: string | null;
  google_place_id: string | null;
  google_maps_url: string;
};

const CATEGORY_LABELS: Record<string, string> = {
  orgao_publico: "Órgão público",
  educacao: "Educação",
  restaurante: "Restaurante",
  padaria: "Padaria",
  bar: "Bar",
  hotel: "Hotel",
  supermercado: "Supermercado",
  posto_combustivel: "Posto de combustível",
  bar_restaurante: "Bar e restaurante",
  cafeteria: "Cafeteria",
};

function slugEmail(id: number, nome: string) {
  const base = nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `estab.${id}.${base || "local"}@viva-test.local`;
}

async function main() {
  const raw = readFileSync(join(__dirname, "data/estabelecimentos-limoeiro.json"), "utf8");
  const payload = JSON.parse(raw) as {
    cidade: string;
    estado: string;
    estabelecimentos: EstabelecimentoJson[];
  };

  const socialAccounts = await prisma.user.findMany({
    where: { passwordHash: null },
    select: { id: true, email: true, name: true },
  });

  await prisma.savedEvent.deleteMany();
  await prisma.event.deleteMany();

  const removed = await prisma.user.deleteMany({
    where: { passwordHash: { not: null } },
  });

  const passwordHash = await hashPassword("viva-estab-demo-nao-login");

  let created = 0;
  for (const est of payload.estabelecimentos) {
    const email = slugEmail(est.id, est.nome);
    const categoryLabel = CATEGORY_LABELS[est.categoria] ?? est.categoria;

    await prisma.user.create({
      data: {
        email,
        passwordHash,
        name: est.nome,
        role: UserRole.professional,
        city: `${payload.cidade} — ${payload.estado}`,
        preferences: {
          establishment: {
            sourceId: est.id,
            categoriaKey: est.categoria,
            endereco: est.endereco,
            telefone: est.telefone,
            googlePlaceId: est.google_place_id,
            googleMapsUrl: est.google_maps_url,
          },
        },
        professionalProfile: {
          create: {
            businessName: est.nome,
            category: categoryLabel,
          },
        },
      },
    });
    created += 1;
  }

  console.log("——— Seed Limoeiro (banco limpo) ———");
  console.log(`Contas com login social mantidas: ${socialAccounts.length}`);
  for (const u of socialAccounts) {
    console.log(`  · ${u.email} (${u.name})`);
  }
  console.log(`Usuários com senha removidos: ${removed.count}`);
  console.log(`Estabelecimentos criados: ${created}`);
  console.log("E-mails de teste: estab.{id}.*@viva-test.local");

  const events = await seedEstablishmentEvents();
  console.log(`Eventos demo: ${events.created} (${events.withPhoto} com foto)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());