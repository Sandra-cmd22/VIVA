import fs from "node:fs/promises";
import path from "node:path";

type PlaceDetailsResponse = {
  status: string;
  result?: { photos?: { photo_reference: string }[] };
  error_message?: string;
};

/** Baixa a primeira foto do lugar (Place Details + Place Photo). Requer GOOGLE_MAPS_API_KEY. */
export async function fetchGooglePlacePhoto(
  placeId: string,
  apiKey: string,
): Promise<Buffer | null> {
  const detailsUrl = new URL("https://maps.googleapis.com/maps/api/place/details/json");
  detailsUrl.searchParams.set("place_id", placeId);
  detailsUrl.searchParams.set("fields", "photos");
  detailsUrl.searchParams.set("key", apiKey);

  const detailsRes = await fetch(detailsUrl);
  if (!detailsRes.ok) return null;
  const details = (await detailsRes.json()) as PlaceDetailsResponse;
  if (details.status !== "OK" || !details.result?.photos?.length) {
    return null;
  }

  const photoRef = details.result.photos[0].photo_reference;
  const photoUrl = new URL("https://maps.googleapis.com/maps/api/place/photo");
  photoUrl.searchParams.set("maxwidth", "1400");
  photoUrl.searchParams.set("photo_reference", photoRef);
  photoUrl.searchParams.set("key", apiKey);

  const photoRes = await fetch(photoUrl, { redirect: "follow" });
  if (!photoRes.ok) return null;
  const type = photoRes.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) return null;
  return Buffer.from(await photoRes.arrayBuffer());
}

export async function loadLocalEstablishmentCover(
  dataDir: string,
  sourceId: number,
): Promise<Buffer | null> {
  for (const ext of [".jpg", ".jpeg", ".webp", ".png"]) {
    const file = path.join(dataDir, "covers", `estab-${sourceId}${ext}`);
    try {
      return await fs.readFile(file);
    } catch {
      /* try next */
    }
  }
  return null;
}

export function extFromImageBuffer(buf: Buffer): string {
  if (buf[0] === 0x89 && buf[1] === 0x50) return ".png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return ".jpg";
  if (buf.slice(0, 4).toString("utf8") === "RIFF") return ".webp";
  return ".jpg";
}