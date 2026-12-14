import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import { extFromImageBuffer, fetchGooglePlacePhoto } from "./lib/googlePlacePhoto.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const coversDir = join(__dirname, "data/covers");

const sourceIds = [1, 2, 4, 7, 9, 12];

async function main() {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!key) {
    console.error("Defina GOOGLE_MAPS_API_KEY no backend/.env (Places API ativa no Google Cloud).");
    process.exit(1);
  }

  const estRaw = readFileSync(join(__dirname, "data/estabelecimentos-limoeiro.json"), "utf8");
  const data = JSON.parse(estRaw) as {
    estabelecimentos: { id: number; nome: string; google_place_id: string | null }[];
  };

  await mkdir(coversDir, { recursive: true });

  let ok = 0;
  for (const id of sourceIds) {
    const est = data.estabelecimentos.find((e) => e.id === id);
    if (!est?.google_place_id) {
      console.warn(`Sem place_id: ${id} ${est?.nome ?? "?"}`);
      continue;
    }
    const buf = await fetchGooglePlacePhoto(est.google_place_id, key);
    if (!buf) {
      console.warn(`Falha ao baixar foto: ${est.nome}`);
      continue;
    }
    const out = join(coversDir, `estab-${id}${extFromImageBuffer(buf)}`);
    await writeFile(out, buf);
    console.log(`Salvo: ${out}`);
    ok += 1;
  }

  console.log(`——— ${ok}/${sourceIds.length} capas baixadas ———`);
  console.log("Rode: pnpm db:seed-events  (atualiza eventos sem capa)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});